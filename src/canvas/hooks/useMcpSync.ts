import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { isTauri, syncActiveCanvas } from "../../services/tauri.ts";
import { subscribeToSceneChanges, useCanvasStore } from "../../stores/canvas.ts";

const MCP_SYNC_DELAY_MS = 1000;

export function useMcpSync(id: string | undefined) {
  const title = useCanvasStore((s) => s.canvasData?.title);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 1. Listen for incoming AI events from Tauri MCP server
  useEffect(() => {
    if (!isTauri()) return;

    let isMounted = true;
    let unlistenAdd: (() => void) | undefined;
    let unlistenClear: (() => void) | undefined;

    async function setupListeners() {
      try {
        unlistenAdd = await listen<ExcalidrawElement[]>("drawx://mcp-add-elements", (event) => {
          if (!isMounted) return;
          const newElements = event.payload;
          if (!Array.isArray(newElements) || newElements.length === 0) return;

          const store = useCanvasStore.getState();
          const { elements: currentElements } = store.getLatestScene();
          store.applyExternalScene([...currentElements, ...newElements]);
        });

        unlistenClear = await listen("drawx://mcp-clear-canvas", () => {
          if (!isMounted) return;
          useCanvasStore.getState().applyExternalScene([]);
        });
      } catch (error) {
        console.error("Failed to setup MCP event listeners:", error);
      }
    }

    void setupListeners();

    return () => {
      isMounted = false;
      if (unlistenAdd) unlistenAdd();
      if (unlistenClear) unlistenClear();
    };
  }, []);

  // 2. Sync active canvas state to Rust (trailing debounce via scene listener)
  useEffect(() => {
    if (!isTauri() || !id) return;

    const scheduleSync = () => {
      if (syncTimerRef.current !== null) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(() => {
        syncTimerRef.current = null;
        const { elements, appState } = useCanvasStore.getState().getLatestScene();
        void syncActiveCanvas(id, title || "Untitled Canvas", elements, appState);
      }, MCP_SYNC_DELAY_MS);
    };

    // Sync once on open / title change, then re-schedule on scene edits
    scheduleSync();
    const unsubscribe = subscribeToSceneChanges(scheduleSync);

    return () => {
      unsubscribe();
      if (syncTimerRef.current !== null) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [id, title]);
}
