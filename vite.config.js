// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "https://cloud-gateway-9be1k7ss.uc.gateway.dev", // api gateway url
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api/, ""), // ✅ remove /api prefix to match downstream api call
      },
    },
  },
});
