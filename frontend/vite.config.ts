import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000";
const proxy = { "/api": api, "/docs": api, "/swagger-ui": api, "/v3/api-docs": api };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy },
  preview: { proxy },
});
