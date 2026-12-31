import { useEffect } from "react";

/**
 * Registers WebMCP tools on mount and unregisters them on unmount via an
 * AbortController. Registration only happens when the browser supports
 * `document.modelContext`, so unsupported browsers skip it silently.
 */
export function useWebMcpTools(factory: () => WebMCP.ModelContextTool[]): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: factory is stable per mount
  useEffect(() => {
    if (typeof document === "undefined" || !document.modelContext) return;

    const tools = factory();
    const controller = new AbortController();
    const signal = controller.signal;

    for (const tool of tools) {
      void document.modelContext.registerTool(tool, { signal });
    }

    return () => {
      controller.abort();
    };
    // Intentionally run once per mount: tools are built from stable callbacks.
  }, []);
}
