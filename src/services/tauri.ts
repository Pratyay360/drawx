import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";
import { invoke } from "@tauri-apps/api/core";

export type Canvas = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  elements: ExcalidrawElement[];
  appState: Partial<AppState>;
};

type RawCanvas = Canvas & {
  created_at?: string;
  updated_at?: string;
  app_state?: Partial<AppState>;
};

export function sanitizeExcalidrawAppState(appState: Partial<AppState>): Partial<AppState> {
  if (
    appState === null ||
    Object.prototype.toString.call(appState) !== "[object Object]" ||
    Array.isArray(appState)
  ) {
    return {};
  }

  // Strip `collaborators` (not serializable) and `theme` (must always come
  // from the app's active theme via the `theme` prop, never from stale storage).
  const { collaborators: _collaborators, theme: _theme, ...serializableAppState } = appState;
  return serializableAppState;
}

function normalizeCanvas(canvas: RawCanvas): Canvas {
  return {
    id: canvas.id,
    title: canvas.title,
    description: canvas.description,
    createdAt: canvas.createdAt ?? canvas.created_at ?? new Date().toISOString(),
    updatedAt: canvas.updatedAt ?? canvas.updated_at ?? new Date().toISOString(),
    elements: Array.isArray(canvas.elements) ? canvas.elements : [],
    appState: sanitizeExcalidrawAppState(canvas.appState ?? canvas.app_state),
  };
}

// Check if we are running inside Tauri
export function isTauri(): boolean {
  if (globalThis.window === undefined) return false;
  // SAFETY: Tauri injects __TAURI_INTERNALS__ onto window at runtime; the
  // cast narrows window to the augmented shape to check presence without
  // widening the global type to unknown.
  const tauriWindow = globalThis.window as Window & {
    __TAURI_INTERNALS__?: object | null;
  };
  return tauriWindow.__TAURI_INTERNALS__ !== undefined;
}

const LOCAL_STORAGE_KEY = "drawx_canvases";

function getLocalStorageCanvases(): Canvas[] {
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_KEY);
    const canvases: unknown = data ? JSON.parse(data) : [];
    return Array.isArray(canvases) ? canvases.map(normalizeCanvas) : [];
  } catch (error) {
    console.error("Failed to parse local storage canvases:", error);
    return [];
  }
}

function saveLocalStorageCanvases(canvases: Canvas[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(canvases));
  } catch (error) {
    console.error("Failed to save canvases to local storage:", error);
  }
}

export async function listCanvases(): Promise<Canvas[]> {
  if (isTauri()) {
    const canvases = await invoke<RawCanvas[]>("list_canvases");
    return canvases.map(normalizeCanvas);
  }
  return getLocalStorageCanvases();
}

export async function createCanvas(title: string): Promise<Canvas> {
  if (isTauri()) {
    const canvas = await invoke<RawCanvas>("create_canvas", { title });
    return normalizeCanvas(canvas);
  }
  const canvases = getLocalStorageCanvases();
  const newCanvas: Canvas = {
    id: `c_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    title,
    description: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    elements: [],
    appState: { viewBackgroundColor: "transparent" },
  };
  canvases.push(newCanvas);
  saveLocalStorageCanvases(canvases);
  return newCanvas;
}

export async function deleteCanvas(id: string): Promise<void> {
  if (isTauri()) {
    await invoke("delete_canvas", { id });
  } else {
    const canvases = getLocalStorageCanvases();
    const filtered = canvases.filter((c) => c.id !== id);
    saveLocalStorageCanvases(filtered);
  }
}

export async function loadCanvas(id: string): Promise<Canvas | null> {
  if (isTauri()) {
    const result = await invoke<RawCanvas | null>("load_canvas", { id });
    return result ? normalizeCanvas(result) : null;
  }
  const canvases = getLocalStorageCanvases();
  return canvases.find((c) => c.id === id) ?? null;
}

export async function saveCanvas(
  id: string,
  elements: ExcalidrawElement[],
  appState: Partial<AppState>,
): Promise<void> {
  const sanitizedAppState = sanitizeExcalidrawAppState(appState);

  if (isTauri()) {
    await invoke("save_canvas", { id, elements, appState: sanitizedAppState });
  } else {
    const canvases = getLocalStorageCanvases();
    const index = canvases.findIndex((c) => c.id === id);
    if (index !== -1) {
      canvases[index].elements = elements;
      canvases[index].appState = sanitizedAppState;
      canvases[index].updatedAt = new Date().toISOString();
      saveLocalStorageCanvases(canvases);
    }
  }
}

export async function updateCanvasTitle(id: string, title: string): Promise<void> {
  if (isTauri()) {
    await invoke("update_canvas_title", { id, title });
  } else {
    const canvases = getLocalStorageCanvases();
    const index = canvases.findIndex((c) => c.id === id);
    if (index !== -1) {
      canvases[index].title = title;
      canvases[index].updatedAt = new Date().toISOString();
      saveLocalStorageCanvases(canvases);
    }
  }
}

export type McpStatus = {
  running: boolean;
  port: number;
  sse_url: string;
  mcp_url: string;
};

export async function syncActiveCanvas(
  id: string,
  title: string,
  elements: ExcalidrawElement[],
  appState: Partial<AppState>,
): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke("sync_active_canvas", {
      id,
      title,
      elements,
      appState: sanitizeExcalidrawAppState(appState),
    });
  } catch (error) {
    console.error("Failed to sync active canvas with MCP:", error);
  }
}

export async function getMcpStatus(): Promise<McpStatus | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<McpStatus>("get_mcp_status");
  } catch (error) {
    console.error("Failed to get MCP status:", error);
    return null;
  }
}

export async function setMcpEnabled(enabled: boolean): Promise<McpStatus | null> {
  if (!isTauri()) return null;
  try {
    return await invoke<McpStatus>("set_mcp_enabled", { enabled });
  } catch (error) {
    console.error("Failed to set MCP enabled:", error);
    return null;
  }
}
