import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
export default defineConfig({
  plugins: [vue()],
  base: "/lab/opspilot/",
  build: { outDir: "../lab/opspilot", emptyOutDir: true },
});
