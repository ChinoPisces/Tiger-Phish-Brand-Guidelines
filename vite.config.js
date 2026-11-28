import { defineConfig } from "vite";

// Served on chinopisces.com through Webflow Cloud, mounted at /tigerphish/guidelines.
// index.html already points every asset at /tigerphish/guidelines/assets/ (including the
// lockup filenames built in JavaScript), so Vite copies public/ through untouched.
export default defineConfig({
  base: "/tigerphish/guidelines/",
  build: { assetsInlineLimit: 0 },
  server: { port: parseInt(process.env.PORT || "8443") },
});
