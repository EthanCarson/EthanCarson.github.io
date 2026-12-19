// Tri-Tide · ESLint config · © 2026 Ethan Carson (MIT)
const js = require("@eslint/js");
const globals = require("globals");
module.exports = [
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser, I18N: "readonly", FLAVOR: "readonly", STAT_KEYWORDS: "readonly" }
    },
    rules: {
      "no-unused-vars": ["error", { args: "after-used", caughtErrors: "none" }],
      "no-implicit-globals": "error",
      "eqeqeq": ["error", "smart"],
      "no-var": "error",
      "prefer-const": "warn"
    }
  },
  { files: ["**/sw.js"], languageOptions: { globals: { ...globals.serviceworker } } }
];
