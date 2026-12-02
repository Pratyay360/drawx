import { LinkProvider } from "@astryxdesign/core/Link";
import { useEffect } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Canvas as CanvasComponent } from "./canvas/main.tsx";
import { LibraryBrowserModal } from "./components/library-browser-modal.tsx";
import { SentryErrorButton } from "./components/sentry-error-button.tsx";
import { StarPrompt } from "./components/star-prompt.tsx";
import { UpdatePrompt } from "./components/update-prompt.tsx";
import { Dashboard } from "./features/dashboard/Dashboard.tsx";
import { isTauri } from "./services/tauri.ts";
import { checkForAppUpdates } from "./updater.ts";

let updateCheckStarted = false;
function maybeCheckForUpdates() {
  if (updateCheckStarted || !isTauri()) return;
  updateCheckStarted = true;
  void checkForAppUpdates();
}

function App() {
  useEffect(() => {
    maybeCheckForUpdates();
  }, []);
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <LinkProvider component={Link}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/canvas/:id" element={<CanvasComponent />} />
        </Routes>
        <LibraryBrowserModal />
        <UpdatePrompt />
        <StarPrompt />
        <SentryErrorButton />
      </LinkProvider>
    </BrowserRouter>
  );
}

export default App;
