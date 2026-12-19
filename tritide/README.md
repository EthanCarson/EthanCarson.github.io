# Tri-Tide · tenpo tu wan

> ⚠️ **Vibe-coded with AI.** This app was written with an AI assistant and may contain bugs. It comes as-is, with no warranty.
> © 2026 **Ethan Carson** · **Free to use and open source** under the [MIT License](LICENSE).

A tiny, positive day journal. Your day has **three blocks** (Morning, Evening and Night by default). Log anything you do, however small, and note what was good about it. Every entry levels up one of five stats: **Mind, Grit, Craft, Heart, Shine**.

- 🌅 The whole theme shifts with the time of day, with a "tide shift" animation, a chime and an optional notification
- ✦ "What was good about it?" earns a silver-lining bonus point
- 📱 Phone-first and installable (PWA), works offline
- 🔒 Data stays on your device (localStorage). No accounts, no tracking, no server
- 💾 Export/import a JSON backup to move between devices
- ⭐ A free local day recap, plus a "Copy AI prompt" button for any chatbot you already use
- 🗣️ English and **toki pona**, in sitelen pona (glyphs) or sitelen Lasina (Latin letters)

## Make it yours: logo and name
Everything owner-specific lives in **`config.js`**:
1. Put your logo in `/brand` (PNG/SVG/WebP, a transparent background works best).
2. In `config.js`, find **`YOUR LOGO GOES HERE`** and set `logo: "brand/your-file.png"`.
3. Set `logoBacking` to `"light"` for dark logos or `"dark"` for white ones. The logo sits in a frosted glass box that stays the same in every period, so it always stands out.
4. Optionally set `logoLink` and `repoUrl` (both must start with `https://`).
5. If you add files, list them in `SHELL` in `sw.js` and bump `CACHE`.

## Run it
No build step. Open `index.html`, or serve the folder:
```
python3 -m http.server 8000
```
(The service worker and notifications need `https` or `localhost`.)

## Put it on GitHub Pages (free)
1. Create a repo and push these files to the root of `main`.
2. Go to **Settings → Pages → Build and deployment → Deploy from a branch → main / root**.
3. Your app will be at `https://<you>.github.io/<repo>/`.
4. On your phone, open it and choose **Add to Home Screen**.

## Good to know
- **Notifications** fire when a period changes while the app is open or in the background. A static site can't wake a closed app (that would need a push server). On iPhone, notifications only work after adding the app to the Home Screen (iOS 16.4+).
- **Clearing browser data deletes your journal.** Export a backup now and then. The app nudges you weekly.
- The day starts when your first block starts, so 1 AM still counts as the previous Night.
- Updating the app? Bump `CACHE` in `sw.js` so phones pick up the new files.

## Files
| File | What |
|---|---|
| `index.html` | Page shell |
| `config.js` | **Owner settings: name, logo, links** |
| `brand/` | Your logo (placeholder included) |
| `style.css` | Glossy glass theme, all three period palettes |
| `app.js` | Logic: periods, entries, stats, shift, recap, backup |
| `i18n.js` | English + toki pona strings, stat flavor lines, auto-stat keywords |
| `sw.js`, `manifest.webmanifest` | Offline + installable |
| `icons/` | App icon (original SVG + PNG renders) |
| `fonts/` | nasin nanpa sitelen pona font + its license |
| `PROMPT.md`, `CHANGES.md` | The prompts this was built from |
| `tools/lint/` | Lint configs + test scripts (optional, for development) |

## Credits and licenses
| Asset | Author | License |
|---|---|---|
| Code, icon, visuals, sounds (WebAudio), placeholder logo | Ethan Carson (AI-assisted) | MIT |
| Source Sans 3 font | Adobe (via Fontsource) | SIL OFL 1.1, `fonts/LICENSE-source-sans-3.txt` |
| nasin nanpa font (sitelen pona) | jan Itan | MIT, `fonts/LICENSE-nasin-nanpa.txt` |

The visual style is inspired by the glossy, bubbly, sky-and-water "aero" look of late-2000s tech. No images, fonts, sounds or names from any product, game or brand are used. The `apple-touch-icon` / `apple-mobile-web-app-*` tags in `index.html` are standard web platform tag names, needed for iPhone home-screen install.

## Development checks
```
cd tools/lint && npm install && npm run lint   # ESLint, html-validate, Stylelint, i18n + toki pona checks
```
