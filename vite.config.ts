import { sentryVitePlugin } from "@sentry/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const host = process.env.TAURI_DEV_HOST;
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;

export default defineConfig(async () => ({
  // GitHub Pages project site lives under /drawx/. Tauri (tauri://localhost)
  // and local dev need "/". The Pages workflow sets GITHUB_PAGES=true.
  base: process.env.GITHUB_PAGES === "true" ? "/drawx/" : "/",
  plugins: [
    react(),
    tailwindcss(),
    // sentryVitePlugin must be last; skips upload without SENTRY_AUTH_TOKEN.
    sentryVitePlugin({
      org: "self-v0w",
      project: "drawx",
      authToken: sentryAuthToken,
      disable: !sentryAuthToken,
      sourcemaps: {
        filesToDeleteAfterUpload: ["./dist/**/*.map"],
      },
    }),
  ],

  clearScreen: false,

  resolve: {
    // @excalidraw/excalidraw exports its CSS under "development" and
    // "production" conditions with no "default" fallback. Tailwind CSS v4's
    // Vite plugin uses enhanced-resolve which doesn't match these by default,
    // so we add them explicitly here.
    conditions: ["development", "production"],
  },

  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },

  build: {
    chunkSizeWarningLimit: 10000,
    sourcemap: sentryAuthToken ? ("hidden" as const) : false,
  },
}));
