/// <reference types="vite/client" />

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "@excalidraw/excalidraw/index.css";
import "./App.css";
import { Theme } from "@astryxdesign/core";
import { useTheme } from "./hooks/use-theme.ts";
import { initSentry, Sentry } from "./lib/sentry.ts";
import { themeRegistry } from "./themes/index.ts";

initSentry();

function ThemedApp() {
  const { themeName, modePreference } = useTheme();
  const entry = themeRegistry[themeName];
  return (
    <Theme theme={entry.theme} mode={entry.darkOnly ? "dark" : modePreference}>
      <App />
    </Theme>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root not found");
const root = ReactDOM.createRoot(rootElement, {
  // Errors caught by Sentry.ErrorBoundary are reported by the boundary itself,
  // so only the hooks it cannot see need handlers.
  onUncaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
});
root.render(
  <React.StrictMode>
    <Sentry.ErrorBoundary
      fallback={
        <div className="dx-fatal">
          <p>Something went wrong.</p>
          <p>Your drawings are safe. Reload the app to continue.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      }
    >
      <ThemedApp />
    </Sentry.ErrorBoundary>
  </React.StrictMode>,
);
