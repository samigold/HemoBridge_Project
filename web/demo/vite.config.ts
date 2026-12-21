import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Puts the script and styles inside index.html, so the demo is one file that opens anywhere. */
const oneFile: Plugin = {
  name: "one-file",
  enforce: "post",
  generateBundle(_, bundle) {
    const html = bundle["index.html"];
    if (html?.type !== "asset") return;
    let page = String(html.source);
    let body = "";
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type === "chunk") {
        page = page.replace(/<script type="module"[^>]*><\/script>/, "");
        body += `<script type="module">${file.code.replace(/<\/script/g, "<\\/script")}</script>`;
      } else if (name.endsWith(".css")) {
        page = page.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${file.source}</style>`);
      } else continue;
      delete bundle[name];
    }
    html.source = page.replace("</body>", () => `${body}</body>`);
  },
};

export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  plugins: [react(), oneFile],
  build: { outDir: "dist", assetsInlineLimit: Infinity },
});
