// Tri-Tide · i18n checks · © 2026 Ethan Carson (MIT)
// 1) en/tp key parity + matching types  2) every lowercase toki pona word has a sitelen pona ligature
// 3) no capitalised words (names) inside toki pona strings, since those must be rendered as Latin spans.
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../../i18n.js"), "utf8"), ctx);
const { I18N, FLAVOR, STAT_KEYWORDS } = ctx.window;
const dict = new Set(require("./tp-words.json").words);
let bad = 0; const fail = (m) => { bad++; console.error("✗ " + m); };

const en = I18N.en, tp = I18N.tp;
for (const k of new Set([...Object.keys(en), ...Object.keys(tp)])) {
  if (!(k in en)) fail(`key "${k}" missing in en`);
  else if (!(k in tp)) fail(`key "${k}" missing in tp`);
  else if (Array.isArray(en[k]) !== Array.isArray(tp[k])) fail(`key "${k}" type differs (list vs string)`);
  else if (typeof en[k] === "string" && (en[k].match(/\{\w+\}/g) || []).sort().join() !== (tp[k].match(/\{\w+\}/g) || []).sort().join()) fail(`key "${k}" placeholders differ`);
}
// Keys whose tp text is deliberately not toki pona (shown in Latin script or sent to an AI)
const SKIP = new Set(["lang_en", "lang_tp_sp", "lang_tp_sl", "aiPrompt"]);
const strings = [];
for (const [k, v] of Object.entries(tp)) if (!SKIP.has(k)) [].concat(v).forEach((s) => strings.push([`tp.${k}`, s]));
for (const [k, v] of Object.entries(FLAVOR.tp)) v.forEach((s) => strings.push([`FLAVOR.tp.${k}`, s]));
for (const [where, s] of strings) {
  const clean = s.replace(/\{\w+\}/g, " ");
  for (const w of clean.split(/[^A-Za-z]+/).filter(Boolean)) {
    if (/[A-Z]/.test(w)) fail(`${where}: capitalised word "${w}" (render names with a Latin span instead)`);
    else if (!dict.has(w)) fail(`${where}: "${w}" has no sitelen pona glyph`);
  }
}
for (const st of Object.keys(STAT_KEYWORDS)) if (!FLAVOR.en[st] || !FLAVOR.tp[st]) fail(`stat "${st}" missing flavor lines`);
console.log(bad ? `\n${bad} problem(s)` : `✓ i18n OK: ${Object.keys(en).length} keys, ${strings.length} toki pona strings, all words have glyphs`);
process.exit(bad ? 1 : 0);
