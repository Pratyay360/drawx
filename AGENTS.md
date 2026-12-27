
[tauri](https://v2.tauri.app/llms.txt)
[react](https://react.dev/llms.txt)
[astyrisk ui](https://astryx.atmeta.com/llms.txt)
[excalidraw](https://deepwiki.com/excalidraw/excalidraw)
sentry
```sentry
```
## Install

Add the Sentry SDK as a dependency using `npm`, `yarn`, or `pnpm`:

```bash
npm install --save @sentry/react
```

## Configure SDK

Create an `instrument.js` file next to your entry point, and initialize Sentry in it:

```javascript
// instrument.js
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: "https://41990cc48e061c70a5a043e635b63eb6@o4510758181208064.ingest.de.sentry.io/4512250072268880",
});

```

Import `instrument.js` as the first import of your entry point, so Sentry starts before the rest of your app. On React 19 and later, pass `Sentry.reactErrorHandler()` to `createRoot` to capture the errors that React handles:

```javascript
// main.jsx
// Import Sentry before anything else, so it can capture errors during startup
import "./instrument";
import * as Sentry from "@sentry/react";
import { createRoot } from "react-dom/client";
import App from "./App";

const container = document.getElementById("root");
// React 19+ reports errors through these hooks
const root = createRoot(container, {
  // Called when an error is thrown and not caught by an ErrorBoundary
  onUncaughtError: Sentry.reactErrorHandler((error, errorInfo) => {
    console.warn("Uncaught error", error, errorInfo.componentStack);
  }),
  // Called when React catches an error in an ErrorBoundary
  onCaughtError: Sentry.reactErrorHandler(),
  // Called when React automatically recovers from errors
  onRecoverableError: Sentry.reactErrorHandler(),
});
root.render(<App />);

```

On React 18 and earlier, wrap your app in `Sentry.ErrorBoundary` to capture rendering errors and show a fallback UI:

```javascript
// App.jsx
import * as Sentry from "@sentry/react";

export default function App() {
  return (
    <Sentry.ErrorBoundary fallback={<p>An error has occurred</p>}>
      <YourAppContent />
    </Sentry.ErrorBoundary>
  );
}

```

## Verify

Render `<ErrorButton />` in one of your components, such as `App.jsx`, then click "Break the world" to send a test error to Sentry. If you selected Logs or Metrics, clicking the button sends those too.

```javascript
import * as Sentry from '@sentry/react';
// Add this button component to your app to test Sentry's error tracking
function ErrorButton() {
  return (
    <button
      onClick={() => {
        throw new Error('This is your first error!');
      }}
    >
      Break the world
    </button>
  );
}
```
```
```
[rust](https://doc.rust-lang.org/style-guide/index.html)


## mcp

Add WebMCP support to this website so browser agents can call its features as structured tools instead of clicking through the UI.

WebMCP is an experimental browser API, available through origin trials in Chrome and Edge. Pages register tools with document.modelContext.registerTool(), passing a tool object (name, description, execute, and optional inputSchema, outputSchema, and annotations) and an options object with an AbortSignal. Aborting the signal is the only way to unregister a tool. Read https://developer.chrome.com/docs/ai/webmcp before writing code, and don't use navigator.modelContext or unregisterTool(), which browsers have removed.

1. Explore the codebase. Identify the framework, how client-side state and the user's session work, and the two or three actions an agent would most likely need, such as search, adding to a cart, or submitting a support form. List each one with the existing function that performs it, then stop and wait for my confirmation before writing code.

2. Choose the integration that fits:
- If the UI uses UI SDK components (@ui-sdk/*), create one agent bridge with createAgent() and call registerTools() in the browser, with an allow callback that refuses any step where step.confirm is set. Follow https://ui-sdk.dev/docs/agents/connect-an-agent/webmcp.
- If the project already runs an MCP server with mcp-handler, upgrade to mcp-handler 2.2.0 or later and add tools that return data to experimental_webMcp.tools. Make sure the MCP route authenticates every request, because the allowlist isn't access control. Bridged calls don't update the page, so use client-side tools for anything that changes what the user sees. Follow https://github.com/vercel/mcp-handler/blob/main/docs/WEBMCP.md.
- Otherwise, register tools by hand. In React or Next.js, register them in a Client Component inside useEffect, and abort the controller in the cleanup function.

3. For each client-side tool:
- Register it only when document.modelContext exists, so unsupported browsers skip it without errors.
- Call the app's existing logic, and update the visible UI so the user sees what the agent did.
- Give it a snake_case name of at most 30 characters, a description of at most 500 characters that says when to use it, and a JSON Schema for its inputs.
- Validate arguments as untrusted input, and keep every server-side authorization check.
- Set readOnlyHint on tools that only read, consequentialHint on purchases, deletions, and sent messages, and untrustedContentHint on tools that return user-generated or external text.
- Register only the tools that apply to the current view, and abort the rest on navigation.

4. If the project uses TypeScript, install webmcp-types and add /// <reference types="webmcp-types" /> to a .d.ts file the TypeScript config includes.

5. Don't add an origin trial token or change production configuration.

When you finish, list each tool with its name, what it does, and its annotations, then list the files you changed. Tell me how to test the tools locally: enable chrome://flags/#enable-webmcp-testing, open the site, and check the WebMCP pane in the Application panel of Chrome DevTools.