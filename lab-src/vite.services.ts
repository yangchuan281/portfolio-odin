import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { resolve } from "node:path";
export default defineConfig({
  root: "mini",
  base: "/lab/",
  plugins: [vue()],
  build: {
    outDir: "../../lab",
    emptyOutDir: false,
    assetsDir: "service-assets",
    rollupOptions: {
      input: ["index.html", "itsm/index.html", "wecom-desk/index.html"].map(
        (p) => resolve("mini", p),
      ),
    },
  },
});
