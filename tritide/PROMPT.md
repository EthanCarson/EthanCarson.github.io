# Build prompt: Tri-Tide (tenpo tu wan)

You are building **Tri-Tide**, a small, positive day journal. It splits each day into three blocks, borrowing an idea from life-sim RPGs: even tiny actions count for something. The user writes down what they did in each block, every entry raises a personal stat, and the app keeps finding the good in it.

## Hard constraints
- Plain **HTML + CSS + vanilla JS** only. No build step, no frameworks, no backend. (Bootstrap/Tailwind are allowed but not needed.)
- **Every asset must be publishable**: no images, sounds or fonts you didn't make, apart from openly licensed ones. Draw visuals with CSS/inline SVG and make sound with WebAudio. The one outside asset is the *nasin nanpa* sitelen pona font (MIT), bundled with its license.
- Hosted for **free** as a static site on GitHub Pages. No API keys, accounts or paid services.
- Don't reference or copy any game's art, names or UI. The idea is borrowed; everything visible is original.

## The key questions, answered
| Question | Decision |
|---|---|
| What device? | **Phone first**. You log in the moment, wherever you are. Mobile-first layout, big tap targets, and installable as a **PWA** (Add to Home Screen) that works offline. Still fine on desktop. |
| Where does data live? | `localStorage` on the device. Private by default, nothing leaves the phone. |
| Do I need to transfer data? | Yes, sometimes (new phone, phone → laptop). **Export/Import a JSON backup file** that merges by entry id, so importing twice is harmless. Gentle reminder to back up every 7 days. No cloud sync (it would need a server, and it stays free). |
| Do I need an AI summary? | Not one that costs money. (1) A **built-in recap generator** that runs locally, is rule-based and upbeat, and works offline in both languages. (2) A **"Copy AI prompt"** button that packages the day's entries into a ready prompt for any chatbot the user already uses. Zero keys, zero cost. |
| How is it free? | Static files on GitHub Pages, no backend, all logic on the client. |
| What would other users need? | First-run setup, a plain privacy statement, editable period names and start times, 12/24h clock, language choice, a reduced-motion option, sound and notification toggles, backup/restore, a "delete everything" button, readable contrast, keyboard access, and a README explaining install + limitations. |

## Core model
- **Three periods**, defaulting to Morning 06:00, Evening 14:00 and Night 20:00. The user can rename them and change start times, which must ascend within one calendar day.
- **The day starts at the first period's start time.** 01:30 still belongs to the previous day's Night.
- **Entry** = `{id, day, period, ts, text, good?, stat}`. `good` is the optional "what was good about it" line.
- **Five original stats**: Mind, Grit, Craft, Heart, Shine (tp: sona, wawa, pali, olin, suno). Stats are *derived* from entries, never stored separately, so imports can't desync them.
  - Each entry gives +1 to its stat, and filling in "the good part" adds a +1 *silver-lining bonus*.
  - If no stat is chosen, guess one from keywords (e.g. "read" → Mind, "gym" → Grit). The user can override.
  - Ranks grow on a gentle triangular curve (3, 9, 18, 30…), and a rank-up gets a little celebration.
- Each entry gets a short positive flavor line ("Small discipline, big energy.").
- Streak = consecutive days with at least one entry.

## The period shift (the signature moment)
- The whole theme changes per period. Stack three sky layers and crossfade them.
  - **Morning**: bright sky, glossy green hill, sun glow, aqua accents.
  - **Evening**: golden-hour peach → pink → aqua horizon, coral accents.
  - **Night**: deep navy → teal, stars, bioluminescent cyan bubbles.
- On crossing a boundary, play a full-screen **"tide shift"** overlay: a glossy wave sweep, the new period's name, and one encouraging line. Add a soft WebAudio chime (a different chord per period) and a **system notification** if the user enabled it.
- Check every 10 s, on tab focus, and with a timeout aimed at the exact boundary.
- Be honest about notifications: they fire while the app is open or in the background. A static site **cannot** push to a closed app without a push server. On iPhone they need the installed PWA (iOS 16.4+). Say this in the settings panel.
- Settings has a "preview next period" button so the shift can be demoed anytime.

## Glossy "aero" theming
Glossy glass panels (`backdrop-filter`, white top-highlight gradient, soft inner borders), aqua pill buttons with specular shine, floating bubbles, lens-flare glows, nature + water + tech optimism. Font: a bundled open-licensed humanist sans (Source Sans 3, OFL) with a `system-ui` fallback. Respect `prefers-reduced-motion`.

## Language: English + toki pona
- Three modes: **English**, **toki pona (sitelen pona)**, **toki pona (sitelen Lasina)**.
- sitelen pona uses *nasin nanpa*'s Latin→glyph ligatures, so the toki pona strings are written in Latin letters and the font turns them into glyphs. One string table serves both scripts.
- Only UI text gets the glyph font. **The user's own entries always use the normal font**, because they may write in any language. Custom period names count as user text too.
- Use only standard toki pona words so every ligature resolves.

## Screens
1. **Today**: header (app name, date, streak), period orb with countdown to the next period, three period tabs, log form (what / the good part / stat chips), entry list for the selected period, stats card, and a Recap button.
2. **History**: past days with entry counts per period; tap one to view or add to it.
3. **Recap modal**: generated recap + Copy recap + Copy AI prompt.
4. **Settings**: periods, language, clock, sound, notifications (+ test), reduced motion, preview shift, export/import, delete all, privacy and about.
5. **First run**: a short welcome that sets the language and period times.

## Files
`index.html`, `style.css`, `i18n.js`, `app.js`, `sw.js`, `manifest.webmanifest`, `config.js` (owner name + logo), `brand/` (logo), `icons/` (self-made SVG + PNGs), `fonts/` (Source Sans 3 + nasin nanpa, with licenses), `README.md`, `LICENSE` (MIT), `PROMPT.md` (this file).

## Done means
No console errors; all three themes and the shift overlay screenshot-checked; toki pona renders as glyphs; export → import round-trips; the layout holds at 375 px and on desktop.
