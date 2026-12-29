# Local layout foundation — preservation record

Release `22.0.1` postdates the Batch 1 snapshot described below.

The original working tree on `main` (HEAD `2b98e55`) included
untracked public applications, graphics, build scripts and portfolio,
and pre-existing removals of older backend files. A Git checkout alone cannot
restore this state. Before editing, 448 original project files were copied and
byte-verified in `.local-cache/batch1-original/snapshot/`. The sibling
`sha256.json` inventories these plus the delivery copy and earlier Phase 1
checkpoint and reports (1,296 hashes); `status.txt` records original Git status.
Keep these local. For recovery stop the local server, compare hashes, and restore
only the affected original files from the snapshot into a separate working copy.
Preserve later work and private local state separately. Never reset the tree.

Protected: `public/sites/**` (including three scoped offline workers, records,
physics, progression, scoring, controls, storage, credits and themes), all original
`public/assets/**` including branding, audio, game UI and card CSS, performance
controller, Prism artwork, `src/graphics/**`, `scripts/gameplay-check.js`, licences,
`.recovery/pre-static-20261225.zip`, existing caches, experiments, `portfolio/`,
root assets, reference video, sibling `Ready to Upload/` and unrelated changes.
Retain the original version. Compare generated `dist/sites/**` separately because
the existing build injects view transitions into top-level destinations.

`public/index.html` is Classic. esbuild compiles `src/lab.js` and lazy Three.js
and Canvas modules; `src/motion.js` handles cards. `LabsPerformance.create`
supplies per-document levels, select/sample/reset/onChange/dispose and burst/
observe; scale caps backing pixels and gameDefault manages independent game
preferences. Keep `labs.visuals.v1`, `labs.games.visuals.v1`, music settings,
the Prism stage and unrelated translator orbit intact. No rendering work here.

Unlike the original Part 3 inventory, the root MP4 is now readable (620,323
bytes, 720×1280, fragmented movie duration 10 seconds). Metadata only; visual
review is deferred. Existing preview is static, without authentication or a
persistent global setting. Batch 1 authorizes three consecutive phases and
defers Golden design, Prism removal and public-page transformation.

`node scripts/catalogue.js` checks `docs/catalogue.json` against source and
generated HTML, project cards and actual Tools metadata. The search flag describes
future inclusion. The hub is a separate collection, the alternate directory page
is a duplicate, and ASCII README is documentation. Two password generators have
different routes. Use `--write` only after reviewing intentional inventory changes.
Filesystem presence alone does not establish functionality; run the browser checks.

## Run locally

Use Node 24.15+ and installed Chrome. The static `npm start` on 4173 remains
independent. The manager uses Node's built-in Argon2id and SQLite; run commands
from `Legend With Server/`. No new packages are needed.

1. `npm run admin:setup` in a private interactive terminal. Enter and confirm a
   unique password (14–256 characters). Input is hidden. Repeating setup replaces
   the credential and invalidates all sessions. No password is preconfigured.
2. `npm run local` builds and starts the application at `http://127.0.0.1:4174/`.
   Use that exact loopback address in Chrome; open `/layout` directly. Chrome
   permits Secure cookies on this loopback origin. Do not proxy or expose this
   development application. The cookie host is shared by ports; use a trusted
   local environment. The database in `.labs-local/` is private; protect the
   directory with your OS account. Never copy it into public assets or share it.
3. Use Preview for a temporary view. Save Changes and confirm to change only
   this local application. Reload other tabs to observe the choice. Golden is
   a plain routing fixture; Classic and both orbits remain available. Stop with
   Ctrl+C. Restarting the app retains the selection.

For deliberately isolated temporary testing only, both setup and local commands
must receive `-- --isolated-development` to set and accept a short test password.
Replace it using standard setup afterwards. Production mode refuses startup.
Missing credentials disable administration; a missing or broken database record
falls back to Classic and blocks saving. Stop the process before restoring a
known good local database; do not overwrite an unreadable database. If the
database is new, the first selection is Classic. Reset credentials after recovery.

Run `npm run test:batch1` for an isolated temporary database and Chrome tests,
then `node scripts/check.js --record` for `.checks/batch1-catalogue.json` with
per-entry browser results. Run `node scripts/gameplay-check.js` and
`node scripts/graphics-check.js` separately. `node scripts/preservation-check.js`
depends on this workstation's private baseline. It checks original hashes
except the explicitly listed edit paths, including both generated changes.

## Route and verification notes

`src/layouts/registry.js` selects either the compiled Classic document or
`src/layouts/golden.html` with catalogue links. Both use `src/shared/projects.js`
for `#games`. `server/public.js` restricts static responses to known files.
`/api/layout` exposes the local selection only. `/layout` checks credentials
and sessions, `/layout/preview/{classic,golden}` requires a session, and
`/api/layout/{login,logout,session,publish}` handles administration. A write
requires explicit confirmation, origin and CSRF validation, a revision and a
unique operation ID. Stale updates conflict. The operation record and selection
commit together. If a response is lost, recheck the current revision before
trying again. Preview mode suppresses homepage music, graphics and game-default
preference writes. Normal destination links leave the preview.

The existing catalogue has 12 games, 4 standalone utilities, and 50 Tools entries
across 9 categories. The 66 individual destinations, collection, documentation,
alias, homepage and error page account for all 71 original HTML documents.
The Tools hub has two links from Classic. No catalogue ID collision, missing
entry, or unmatched tool directory was found. Re-run the catalogue checks after
changes. No public search interface, visual prototype or additional information
pages are included in this batch.
