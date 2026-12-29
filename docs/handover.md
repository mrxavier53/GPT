# Legendary Labs 22.0.1 — local handover

Use Node.js 24.7 or newer with npm. The Windows launcher installs missing
build dependencies, builds `dist/` and opens http://127.0.0.1:4174/ when
the application is listening. The command-line equivalent is
`npm ci` on first use, then `npm run local -- --open`. Stop with Ctrl+C.
Restart an older running application after replacing files: it caches the
homepage documents and route list at startup.

For an independent static preview, run `npm start` or
`"Start Legendary Labs.bat" static`. Open http://127.0.0.1:4173/golden/
or http://127.0.0.1:4173/classic/. The static root opens Classic. The
application root follows the selected layout, with Classic as its fallback.
Appearance preferences are separate for each port.

## Release contents

- Only `dist/` contains the built public site. Keep server code, local
  settings, credentials, recovery files, checks and dependencies private.
- `scripts/build.js` and `scripts/golden.js` assemble the site from `public/`,
  `src/`, `prototype/` and `docs/catalogue.json`. Edit source and rebuild.
- Public routes: `/golden/`, `/classic/`, `/about/`, `/studio/`, `/contact/`,
  `/privacy/`, `/terms/` and the existing `/sites/` destinations.
- The theme switch saves `labs.golden.theme.v1`. Use the footer's system
  option to clear that choice. Graphics → Compatibility selects Canvas2D;
  Static keeps the still artwork.

## Verification

After `npm run build`, run `node scripts/catalogue.js`, then the following
Chrome suites individually with `node scripts/<name>.js`: `check`,
`golden-check`, `gameplay-check`, `mobile-check`, `graphics-check`,
`stability-check`, `performance-check`.

The release passed 77 page checks, 75 internal link checks, 12 games,
50 tools, four utility smoke checks and three offline reloads. Golden was
tested in both themes, including its five information pages. WebGL2 used
Intel Iris Pro 5200 hardware. WebGPU used SwiftShader. Physical mobile,
native WebGPU and extended thermal or memory testing remain unverified.
The public routing and launcher tests used isolated fixtures. Administrator
setup, database access and persistent layout publication remain separate.
