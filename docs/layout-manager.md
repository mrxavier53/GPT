# Layout Manager — Legendary Labs 22.0.1

## Local Windows app

Start `Start Legendary Labs.bat` with Node 24.7 or newer. Visit
http://127.0.0.1:4174/layout. The first visit creates a one-time code in
`.labs-local/setup-code.txt` next to the SQLite file. Copy the code into
the form, choose a private password of 14–256 characters, then sign in.
The code expires when the process stops and is removed after successful
setup. If you restart before setup, refresh `/layout` for the new code.
`npm run admin:setup` is the interactive local password reset command.

Select Classic or Golden, preview, then save and confirm. Visitors see the
selection on their next visit to `/`. The local file `.labs-local/layout.sqlite`
stores the selection and revision, password verifier and session records.
Keep the directory private. Do not upload it. Each browser still controls
its own Pearl/Obsidian preference. `/classic/` and `/golden/` stay available.
The static preview on port 4173 has no manager.

## Online Node service with MongoDB

Use a Node host with HTTPS and a private runtime environment. The server needs
`server/`, `src/`, `dist/`, `docs/catalogue.json` and both package files.
Build from the full project with `npm ci` and `npm run build`, or use the
prebuilt dist with `npm ci --omit=dev`. Only the Node app should serve
the website. Do not expose the project directory or serve `dist/index.html`
directly for `/`, since that bypasses layout selection.

1. Create a MongoDB database user with read/write access only to the chosen
   database. Allow network access from your server. Use the Atlas Drivers
   connection string with percent-encoded credentials. Keep TLS enabled.
2. Configure the values in `mongodb.env.example` as server secrets or copy
   it to `.env` beside `package.json` on the server. Set `PUBLIC_ORIGIN` to
   your exact public HTTPS origin. Leave `HOST=127.0.0.1` behind a local proxy
   or use the private bind address required by your host. Preserve the
   public Host header; terminate HTTPS before the Node process. Disable
   caching for `/`, `/index.html`, `/layout` and `/api/layout` and subpaths.
3. In a trusted interactive terminal with those variables, run
   `npm run admin:setup:online` once. It sets the MongoDB administrator
   password and invalidates previous sessions. Use a different password
   from your database user's password. There is no online signup route.
4. Run `npm run online` as the start command. Open `/layout` over HTTPS.
   A new database starts with Classic. Local credentials and settings are
   not transferred. Choose the desired layout in the online manager.

`npm start` remains the static preview. The online service requires an
accessible MongoDB deployment and a configured administrator; it does not
silently switch to SQLite. Keep the connection string out of source code,
client bundles, logs, screenshots and shared files.
