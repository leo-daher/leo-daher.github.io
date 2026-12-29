import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || "/",
  build: {
    sourcemap: true,
    rolldownOptions: isSsrBuild
      ? {}
      : { input: ["index.html", "os/index.html"] },
  },
}));
