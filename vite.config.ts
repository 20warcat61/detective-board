import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Папка, в которой сайт лежит на сервере: "/" или "/имя-репозитория/".
// На GitHub Pages значение подставляет .github/workflows/deploy.yml.
const trimmed = (process.env.BASE_PATH ?? "").replace(/^\/+|\/+$/g, "");
const base = trimmed ? `/${trimmed}/` : "/";

// Owlbear Rodeo отсчитывает пути из manifest.json от корня домена,
// поэтому при сборке в dist/manifest.json к ним добавляется base.
function manifestBase(): Plugin {
  let file = "";
  return {
    name: "manifest-base",
    apply: "build",
    configResolved(config) {
      file = resolve(config.root, config.build.outDir, "manifest.json");
    },
    closeBundle() {
      const manifest = JSON.parse(readFileSync(file, "utf8"));
      const prefix = (path: string) => base + path.replace(/^\//, "");
      manifest.icon = prefix(manifest.icon);
      manifest.action.icon = prefix(manifest.action.icon);
      manifest.action.popover = prefix(manifest.action.popover);
      manifest.background_url = prefix(manifest.background_url);
      writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n");
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), manifestBase()],
  server: { cors: { origin: "https://www.owlbear.rodeo" } },
});
