import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const api = process.env.API_URL ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    // page addresses in App.tsx must not start with any of these
    proxy: Object.fromEntries(["/auth", "/users", "/profile", "/facility", "/donation"].map((p) => [p, api])),
  },
});
