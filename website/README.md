# PayNudge website

Run `npm ci` and `npm run dev` from the repository root. Visit [the local website](http://127.0.0.1:4310/).

- `src/main.jsx` contains the marketing site, authentication, and workspace.
- `src/motion.jsx` controls GSAP motion, reduced-motion handling, and day/night mode.
- `src/pages.jsx` contains contact and policy pages.
- `public/` contains the cloud backdrop, social preview, and theme bootstrap.
- `build.js` pre-renders routes and bundles the site into the root `dist/` directory.

Run `npm run build` followed by `npm start` to serve a compiled build. The standalone `dist/PayNudge.html` is a device-only preview. Use the [shared server](../server/) for accounts, automatic emails and subscriptions. See the [deployment guide](../docs/PayNudge-Operations.md).
