# Tiger Phish brand guidelines

Static brand guidelines page, served at chinopisces.com/tigerphish/guidelines through Webflow Cloud (same setup as the Tutenramen guidelines).

- `index.html`: redirects the old address (/tigerphish/guidelines) to the Webflow CMS page at /guidelines/tiger-phish.
- `source/index.html`: the original static page, with inline CSS and JavaScript. It is the input for `webflow-template/tools/convert.py`.
- `public/assets/`: logo files, lockups, misuse examples and illustrations.

`pnpm dev` to preview, `pnpm build` for the production build. Asset paths are absolute (`/tigerphish/guidelines/assets/...`); if the mount path changes, update `base` in `vite.config.js` and the paths in `index.html` together.
