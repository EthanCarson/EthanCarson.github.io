# Change prompt: round 2 (ownership, notices, logo, IP scrub, lint)

You are revising **Tri-Tide**, the static HTML/CSS/JS day journal built from `PROMPT.md`. Keep every existing feature and the look. Make these changes:

## 1. AI notice + ownership
- The project is **© 2026 Ethan Carson**, **free to use and open source under the MIT License**.
- Show a clear **"vibe-coded with AI"** notice: it was written with an AI assistant, may contain bugs, and comes with no warranty. Put it:
  - in a credits card at the bottom of the main screen (always visible, both languages),
  - in the first-run welcome sheet (short version),
  - in Settings → About,
  - at the top of `README.md`,
  - in a header comment in every source file,
  - in `LICENSE` (MIT, copyright Ethan Carson; third-party font licenses listed separately).
- In toki pona mode, translate the notice. Proper names (Ethan Carson, MIT) always render in Latin script and never go through the glyph font.

## 2. Logo slot
- Add `config.js`: one obvious, commented place for the owner's settings: name, logo path, alt text, optional link, backing style (`"light"` / `"dark"`), and repo URL.
- Ship a self-made placeholder `brand/logo.svg` that says "YOUR LOGO", to be replaced with his file.
- Render the logo inside a **glass box** (frosted, bordered, glossy highlight, like the other panels) that keeps a **fixed backing in every period**, so the logo always stands out on bright morning, sunset or night skies.
- Mark the spot in `index.html` and `config.js` with a big `YOUR LOGO GOES HERE` comment.
- If the image fails to load, show a neat placeholder instead of a broken-image icon.

## 3. IP scrub
- No game, franchise or brand names anywhere: code, comments, UI strings, docs, file names.
- Don't reference commercial fonts in the font stack. Bundle an openly licensed humanist sans (Source Sans 3, OFL) with its license, and fall back to `system-ui`.
- Keep the required platform names that are web standards (`apple-touch-icon`, `apple-mobile-web-app-*` meta tags), since those are functional APIs, not branding.
- List every third-party asset with its license in README → Credits.

## 4. Lint + bug hunt (do it, don't just describe it)
- **ESLint** (recommended rules, browser + service worker globals) on all JS.
- **html-validate** on `index.html`.
- **Stylelint** (recommended config) on `style.css`.
- **i18n parity**: every key in `en` exists in `tp` and the reverse, with matching types (string vs list).
- **toki pona dictionary check**: every lowercase word in the toki pona strings must be in nasin nanpa's word list, so every glyph ligature resolves.
- **XSS test**: log an entry like `<img src=x onerror=…>` and confirm it shows as text and never runs.
- **Accessibility**: run axe-core on the main screen and the settings sheet in all three periods.
- **Browser smoke tests**: all languages × all periods, the period crossing, export → import round trip, delete confirm, a missing logo file, 320 px width with no horizontal scroll, and zero console errors.
- Fix everything real that these turn up. List what was found and fixed.
