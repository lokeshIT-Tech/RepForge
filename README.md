# RepForge
Workout and body-weight tracker (React + Vite, installable PWA).

- **Publish:** GitHub → Settings → Pages → Deploy from a branch → `main` → `/docs`.
- **Change code:** `npm install`, `npm run dev`; `npm run build` rewrites `docs/`.
- **Your data:** never commit your sheets or backups to this repository. Import them inside the app (Settings).

Two ways in: **Sign in with Google** (data in a `RepForge – Data` sheet in your own Drive) or **Try demo** (data stays in the browser).
The OAuth client ID is in `src/config.js`; the authorised redirect URI is the app's own address.

`public/vendor/xlsx.full.min.js` is SheetJS Community Edition (Apache-2.0, see `xlsx-LICENSE`).
