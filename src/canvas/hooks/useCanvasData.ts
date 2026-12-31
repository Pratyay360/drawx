import { useEffect, useRef } from "react";
import { subscribeToSceneChanges, useCanvasStore } from "../../stores/canvas.ts";

const AUTO_SAVE_DELAY_MS = 1500;

export function useCanvasData(id: string | undefined) {
  // Subscribe only to initial load & lifecycle state (never live stroke data)
  const elements = useCanvasStore((s) => s.elements);
  const appState = useCanvasStore((s) => s.appState);
  const loading = useCanvasStore((s) => s.loading);
  const loadError = useCanvasStore((s) => s.loadError);
  const isChangingCanvas = useCanvasStore((s) => s.isChangingCanvas);

  // Get actions (stable references, no re-renders)
  const fetchCanvas = useCanvasStore((s) => s.fetchCanvas);
  const handleExcalidrawChange = useCanvasStore((s) => s.handleExcalidrawChange);
  const reset = useCanvasStore((s) => s.reset);
  const setExcalidrawAPI = useCanvasStore((s) => s.setExcalidrawAPI);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch canvas on mount / ID change and flush unsaved changes on leave
  useEffect(() => {
    if (!id) return;
    reset();
    void fetchCanvas(id, true);

    return () => {
      if (autoSaveTimerRef.current !== null) {
        globalThis.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      useCanvasStore.getState().flushPendingSave(id);
    };
  }, [id, reset, fetchCanvas]);

  // Trailing-debounce auto-save: resets while drawing so save never fires mid-stroke
  useEffect(() => {
    if (!id) return;

    return subscribeToSceneChanges(() => {
      const state = useCanvasStore.getState();
      if (state.loading || state.isChangingCanvas) return;

      if (autoSaveTimerRef.current !== null) {
        globalThis.clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = globalThis.setTimeout(() => {
        autoSaveTimerRef.current = null;
        void useCanvasStore.getState().save(id);
      }, AUTO_SAVE_DELAY_MS);
    });
  }, [id]);

  return {
    elements,
    appState,
    loading,
    loadError,
    isChangingCanvas,
    setExcalidrawAPI,
    fetchCanvas,
    handleExcalidrawChange,
  };
}
