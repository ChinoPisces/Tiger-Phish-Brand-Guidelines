# Tiger Phish brand guidelines

Static brand guidelines page, served at chinopisces.com/tigerphish/guidelines through Webflow Cloud (same setup as the Tutenramen guidelines).

- `index.html`: the complete page, with inline CSS and JavaScript.
- `public/assets/`: logo files, lockups, misuse examples and illustrations.

`pnpm dev` to preview, `pnpm build` for the production build. Asset paths are absolute (`/tigerphish/guidelines/assets/...`); if the mount path changes, update `base` in `vite.config.js` and the paths in `index.html` together.
