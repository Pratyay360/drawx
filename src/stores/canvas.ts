import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { create } from "zustand";
import {
  areAppStatesEqual,
  type ElementSignature,
  getPersistentAppState,
  haveElementsChanged,
  syncElementSignatures,
} from "../canvas/lib/canvasState.ts";
import { loadCanvas, sanitizeExcalidrawAppState, saveCanvas } from "../services/tauri.ts";

export type SaveStatus = "saved" | "unsaved" | "saving";

export type CanvasData = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  elements: ExcalidrawElement[];
  appState: Partial<AppState>;
};

type CanvasStore = {
  // State (only initial load & UI metadata; live stroke data stays non-reactive)
  canvasData: CanvasData | null;
  elements: ExcalidrawElement[];
  appState: Partial<AppState>;
  loading: boolean;
  loadError: string | null;
  isChangingCanvas: boolean;
  saveStatus: SaveStatus;
  titleInput: string;
  isEditingTitle: boolean;
  excalidrawAPI: ExcalidrawImperativeAPI | null;

  // Actions
  fetchCanvas: (canvasId: string, isInitialMount: boolean) => Promise<void>;
  save: (canvasId: string) => Promise<void>;
  flushPendingSave: (canvasId: string) => void;
  handleExcalidrawChange: (
    elements: readonly import("@excalidraw/excalidraw/element/types").OrderedExcalidrawElement[],
    appState: AppState,
    files: import("@excalidraw/excalidraw/types").BinaryFiles,
  ) => void;
  applyExternalScene: (elements: ExcalidrawElement[], appState?: Partial<AppState>) => void;
  getLatestScene: () => {
    elements: ExcalidrawElement[];
    appState: Partial<AppState>;
  };
  setTitleInput: (title: string) => void;
  setIsEditingTitle: (editing: boolean) => void;
  setExcalidrawAPI: (api: ExcalidrawImperativeAPI | null) => void;
  reset: () => void;
};

// Non-reactive scene state so pointermove/onChange during sketching never
// triggers Zustand subscriber re-renders of Canvas, Sidebar, or Excalidraw.
let activeCanvasId: string | null = null;
let latestElements: readonly ExcalidrawElement[] = [];
let latestAppState: Partial<AppState> = { viewBackgroundColor: "transparent" };
let lastSavedElements: ElementSignature[] = [];
let lastSavedAppState: Partial<AppState> = {
  viewBackgroundColor: "transparent",
};
let changeRevision = 0;
let savedRevision = 0;
let fetchSeq = 0;
let isSaving = false;
const sceneChangeListeners = new Set<() => void>();

function notifySceneChangeListeners() {
  for (const listener of sceneChangeListeners) {
    listener();
  }
}

/**
 * Subscribe to scene edits outside React state (used for trailing-debounce
 * auto-save and MCP sync without re-rendering components on every stroke).
 */
export function subscribeToSceneChanges(listener: () => void): () => void {
  sceneChangeListeners.add(listener);
  return () => {
    sceneChangeListeners.delete(listener);
  };
}

const initialState = {
  canvasData: null,
  elements: [] as ExcalidrawElement[],
  appState: { viewBackgroundColor: "transparent" } as Partial<AppState>,
  loading: true,
  loadError: null as string | null,
  isChangingCanvas: false,
  saveStatus: "saved" as SaveStatus,
  titleInput: "",
  isEditingTitle: false,
  excalidrawAPI: null as ExcalidrawImperativeAPI | null,
};

export const useCanvasStore = create<CanvasStore>()((set, get) => ({
  ...initialState,

  fetchCanvas: async (canvasId, isInitialMount) => {
    const seq = ++fetchSeq;
    activeCanvasId = canvasId;

    if (isInitialMount) {
      set({ loading: true, loadError: null });
    } else {
      set({ isChangingCanvas: true });
    }

    try {
      const data = await loadCanvas(canvasId);
      if (seq !== fetchSeq) return;

      if (data) {
        const sanitizedAppState = sanitizeExcalidrawAppState(data.appState);
        if (!sanitizedAppState.viewBackgroundColor) {
          sanitizedAppState.viewBackgroundColor = "transparent";
        }
        const resolvedElements = data.elements || [];
        const persistentAppState = getPersistentAppState(sanitizedAppState);

        latestElements = resolvedElements;
        latestAppState = persistentAppState;
        syncElementSignatures(resolvedElements, lastSavedElements);
        lastSavedAppState = persistentAppState;
        changeRevision = 0;
        savedRevision = 0;

        set({
          canvasData: { ...data, appState: sanitizedAppState },
          elements: resolvedElements,
          appState: sanitizedAppState,
          titleInput: data.title,
          loadError: null,
          saveStatus: "saved",
        });

        const api = get().excalidrawAPI;
        if (api) {
          api.updateScene({
            elements: resolvedElements,
            appState: { ...sanitizedAppState } as AppState,
          });
        }
      } else {
        set({ loadError: "This drawing was not found." });
      }
    } catch (error) {
      if (seq !== fetchSeq) return;
      console.error("Failed to load canvas:", error);
      set({
        loadError:
          error instanceof Error ? error.message : "Could not load this drawing. Please try again.",
      });
    } finally {
      if (seq === fetchSeq) {
        if (isInitialMount) {
          set({ loading: false });
        } else {
          set({ isChangingCanvas: false });
        }
      }
    }
  },

  save: async (canvasId) => {
    if (isSaving || activeCanvasId !== canvasId) return;
    const seqAtStart = fetchSeq;
    const revAtStart = changeRevision;
    isSaving = true;
    set({ saveStatus: "saving" });
    try {
      await saveCanvas(canvasId, [...latestElements] as ExcalidrawElement[], latestAppState);
      if (seqAtStart !== fetchSeq || activeCanvasId !== canvasId) return;
      if (revAtStart > savedRevision) savedRevision = revAtStart;
      if (changeRevision === revAtStart) {
        set({ saveStatus: "saved" });
      } else {
        // Edits arrived while saveCanvas was in flight; keep dirty and re-schedule.
        set({ saveStatus: "unsaved" });
        notifySceneChangeListeners();
      }
    } catch (error) {
      console.error("Failed to save canvas:", error);
      if (seqAtStart === fetchSeq && activeCanvasId === canvasId) {
        set({ saveStatus: "unsaved" });
      }
    } finally {
      isSaving = false;
    }
  },

  flushPendingSave: (canvasId) => {
    if (activeCanvasId !== canvasId || changeRevision === savedRevision) return;
    const revAtFlush = changeRevision;
    const elementsSnapshot = [...latestElements] as ExcalidrawElement[];
    const appStateSnapshot = { ...latestAppState };
    void saveCanvas(canvasId, elementsSnapshot, appStateSnapshot)
      .then(() => {
        if (activeCanvasId !== canvasId) return;
        if (revAtFlush > savedRevision) savedRevision = revAtFlush;
      })
      .catch((error) => {
        console.error("Failed to flush pending canvas save:", error);
        if (activeCanvasId === canvasId) {
          set({ saveStatus: "unsaved" });
        }
      });
  },

  handleExcalidrawChange: (excalidrawElements, excalidrawAppState) => {
    const elementsChanged = haveElementsChanged(excalidrawElements, lastSavedElements);
    const appStateChanged = !areAppStatesEqual(excalidrawAppState, lastSavedAppState);

    if (!elementsChanged && !appStateChanged) return;

    if (elementsChanged) {
      syncElementSignatures(excalidrawElements, lastSavedElements);
      latestElements = excalidrawElements;
    }
    if (appStateChanged) {
      const persistentState = getPersistentAppState(excalidrawAppState);
      lastSavedAppState = persistentState;
      latestAppState = persistentState;
    }

    changeRevision++;
    if (get().saveStatus === "saved") {
      set({ saveStatus: "unsaved" });
    }
    notifySceneChangeListeners();
  },

  applyExternalScene: (nextElements, nextAppState) => {
    const api = get().excalidrawAPI;
    const resolvedAppState = nextAppState ? getPersistentAppState(nextAppState) : latestAppState;

    if (api) {
      api.updateScene({
        elements: nextElements,
        ...(nextAppState ? { appState: { ...resolvedAppState } as AppState } : {}),
      });
    }

    latestElements = nextElements;
    latestAppState = resolvedAppState;
    syncElementSignatures(nextElements, lastSavedElements);
    lastSavedAppState = resolvedAppState;
    changeRevision++;

    if (get().saveStatus !== "unsaved") {
      set({ saveStatus: "unsaved" });
    }
    notifySceneChangeListeners();
  },

  getLatestScene: () => ({
    elements: [...latestElements] as ExcalidrawElement[],
    appState: { ...latestAppState },
  }),

  setTitleInput: (title) => set({ titleInput: title }),
  setIsEditingTitle: (editing) => set({ isEditingTitle: editing }),
  setExcalidrawAPI: (api) => set({ excalidrawAPI: api }),
  reset: () => {
    fetchSeq++;
    activeCanvasId = null;
    isSaving = false;
    latestElements = [];
    latestAppState = { viewBackgroundColor: "transparent" };
    lastSavedElements = [];
    lastSavedAppState = { viewBackgroundColor: "transparent" };
    changeRevision = 0;
    savedRevision = 0;
    set(initialState);
  },
}));
