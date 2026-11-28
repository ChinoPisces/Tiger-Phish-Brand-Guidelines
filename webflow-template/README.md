# Brand guidelines Webflow template

The guidelines page is rebuilt natively in Webflow as the **Brand Guidelines** CMS collection template
(chinopisces.com/guidelines/<brand>). Layout, classes and content live in Webflow; this folder holds the parts
Webflow classes can't express.

- `guidelines.css` – motion, curved joins, media queries, descendant selectors. Loaded in the template's page head.
- `guidelines.js` – brand tokens, lockup previews, background controls and all scroll motion. Registered as a page script.
- `tools/` – the converter that produced the template from the approved static page (`convert.py`, `prelude.js`,
  `boot.js` for the inline brand bootstrap embed, and `harness.py` for a local side-by-side check).

Both files are served from jsDelivr pinned to a commit, with Subresource Integrity. After changing them,
commit, then update the URL/hash in Webflow (page head link and the registered script version).
