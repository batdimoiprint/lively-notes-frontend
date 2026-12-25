import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { ProxyOptions } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

// The app only calls its own origin. vercel.json forwards /api in production,
// and Vite forwards it to a local backend in development and preview.
const backend = process.env.LIVELY_BACKEND ?? "http://localhost:3000";

const proxy: Record<string, ProxyOptions> = {
  "/api": {
    target: backend,
    // Answer like a gateway when the backend is down, so queued notes keep waiting.
    configure: (server) =>
      server.on("error", (_error, _request, response) => {
        if ("writeHead" in response && !response.headersSent) response.writeHead(502).end();
      }),
  },
  "/ws": { target: backend, ws: true },
};

// `tailscale serve` gives phones an HTTPS address under this domain.
const allowedHosts = [".ts.net"];

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
    VitePWA({
      filename: "sw.js",
      registerType: "autoUpdate",
      injectRegister: null, // src/lib/pwa.ts registers it.
      manifest: false, // public/site.webmanifest
      workbox: {
        globPatterns: ["**/*.{html,woff2,ttf,png,ico,webmanifest}"],
        importScripts: ["/push-sw.js"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/ws/],
        // The single-file build holds the whole app.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Give every file a revision. The plugin leaves it out for files in the
        // assets folder, which is the root here, and then a device that has
        // index.html stored never replaces it.
        dontCacheBustURLsMatching: /^$/,
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Shown in settings, to tell which version a device runs.
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  server: { proxy, allowedHosts },
  preview: { proxy, allowedHosts },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    globals: true,
    // Editor tests take seconds when a build runs next to them.
    testTimeout: 20_000,
  },
});
