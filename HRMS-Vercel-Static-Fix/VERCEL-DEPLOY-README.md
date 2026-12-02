# HRMS — Vercel Static Frontend

This package is prepared for Vercel static hosting. It intentionally excludes `server.js`, `package.json`, and `db.json` because the original Node HTTP server is not a Vercel serverless handler and the JSON-file database is not persistent on Vercel.

## Deploy
1. Extract these files into the **root** of the GitHub repository connected to Vercel.
2. Remove the old `server.js`, `package.json`, `db.json`, and `test-hrms.js` from that repository (they are not included in this static package).
3. Vercel Project Settings → Build & Deployment: Framework Preset `Other`, Build Command blank, Output Directory `.`.
4. Commit and push to the connected `main` branch; Vercel will redeploy.
5. Open the site and use the demo credentials below.

## Demo login (LocalStorage mode)
- Admin: `admin` / `admin123`
- HR: `hr` / `hr123`
- Employee: `EMP120124` / `emp123`

This static deployment stores changes in the browser's LocalStorage, not in a shared database. For shared, persistent multi-user data, deploy the backend separately with a persistent database and configure the frontend API URL.
