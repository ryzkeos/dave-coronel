import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 6008,
    strictPort: true,
    allowedHosts: true,
    proxy: { "/api": "http://localhost:4008" },
  },
  preview: {
    host: "0.0.0.0",
    port: 6008,
    strictPort: true,
    allowedHosts: true,
    proxy: { "/api": "http://localhost:4008" },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test_setup.ts"],
    css: false,
  },
});
