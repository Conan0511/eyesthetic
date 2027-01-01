import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const apiPort = process.env.API_PORT || "8005";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: ["es2019", "safari14"], // Full compatibility with iPhone 11 iOS Safari
  },
  server: {
    host: true, // Exposes on LAN so iPhone 11 can connect over Wi-Fi!
    allowedHosts: true, // Allows HTTPS tunnel domains (e.g. trycloudflare.com) for iPhone access anywhere
    port: Number(process.env.PORT || 5173),
    strictPort: true,
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: true,
      },
      "/media": {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: true,
      },
    },
  },
});
