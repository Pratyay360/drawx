import { mergeLibraryItems } from "@excalidraw/excalidraw";
import type { LibraryItem } from "@excalidraw/excalidraw/types";
import { invoke } from "@tauri-apps/api/core";
import { notifyLibraryConfigUpdated, notifyLibraryItemsInstalled } from "./library-events.ts";
import type { SavedLibrary } from "./library-types.ts";
import { isTauri } from "./tauri.ts";

const SAVED_LIBRARIES_KEY = "drawx_saved_libraries";
const USER_LIBRARY_KEY = "drawx_user_library";

export async function getSavedLibraries(): Promise<SavedLibrary[]> {
  if (isTauri()) {
    try {
      const libs = await invoke<SavedLibrary[]>("get_saved_libraries");
      // Ensure items array is always present (handle legacy data)
      return libs.map((lib) => ({
        ...lib,
        items: Array.isArray(lib.items) ? lib.items : [],
        item_names: Array.isArray(lib.item_names) ? lib.item_names : [],
      }));
    } catch (error) {
      console.error("Failed to load saved libraries:", error);
      return [];
    }
  }
  try {
    const data = localStorage.getItem(SAVED_LIBRARIES_KEY);
    if (!data) return [];
    const parsed: unknown = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    // SAFETY: localStorage JSON is produced by saveLibraryToConfig/saveLibraryContent
    // which serializes SavedLibrary; we validate Array.isArray and normalize per-item
    // arrays, so the narrow cast to SavedLibrary[] restores the owned domain type.
    const typedLibraries = parsed as SavedLibrary[];
    // Ensure items array is always present (handle legacy data)
    return typedLibraries.map((lib) => {
      const typed = lib;
      return {
        ...typed,
        items: Array.isArray(typed.items) ? typed.items : [],
        item_names: Array.isArray(typed.item_names) ? typed.item_names : [],
      };
    });
  } catch (error) {
    console.error("Failed to parse saved libraries:", error);
    return [];
  }
}

/** Upsert the metadata bookmark for a library (content is managed separately). */
export async function saveLibraryToConfig(library: SavedLibrary): Promise<void> {
  if (isTauri()) {
    await invoke("save_library", { library });
  } else {
    const saved = await getSavedLibraries();
    const next = saved.filter((lib) => lib.id !== library.id);
    next.push(library);
    localStorage.setItem(SAVED_LIBRARIES_KEY, JSON.stringify(next));
  }
  notifyLibraryConfigUpdated();
}

/** Persist fetched content (item names + normalized items) for a saved library. */
export async function saveLibraryContent(
  id: string,
  itemNames: string[],
  items: readonly LibraryItem[],
): Promise<void> {
  if (isTauri()) {
    await invoke("save_library_content", { id, itemNames, items });
  } else {
    const saved = await getSavedLibraries();
    const next = saved.map((lib) =>
      lib.id === id
        ? {
            ...lib,
            item_names: itemNames,
            items,
            fetched_at: new Date().toISOString(),
          }
        : lib,
    );
    localStorage.setItem(SAVED_LIBRARIES_KEY, JSON.stringify(next));
  }
  notifyLibraryConfigUpdated();
}

export async function removeLibraryFromConfig(id: string): Promise<void> {
  if (isTauri()) {
    await invoke("remove_saved_library", { id });
  } else {
    const saved = await getSavedLibraries();
    localStorage.setItem(SAVED_LIBRARIES_KEY, JSON.stringify(saved.filter((lib) => lib.id !== id)));
  }
  notifyLibraryConfigUpdated();
}

/** The user's full in-editor library (downloaded + hand-added items), persisted. */
export async function getUserLibrary(): Promise<LibraryItem[]> {
  if (isTauri()) {
    try {
      return await invoke<LibraryItem[]>("get_user_library");
    } catch (error) {
      console.error("Failed to load user library:", error);
      return [];
    }
  }
  try {
    const data = localStorage.getItem(USER_LIBRARY_KEY);
    const parsed: unknown = data ? JSON.parse(data) : [];
    // SAFETY: USER_LIBRARY_KEY is written only by setUserLibrary which serializes
    // LibraryItem[]; Array.isArray guards the shape, so the cast restores the library
    // domain type for read-back without widening to unknown.
    return Array.isArray(parsed) ? (parsed as LibraryItem[]) : [];
  } catch (error) {
    console.error("Failed to parse user library:", error);
    return [];
  }
}

export async function setUserLibrary(items: readonly LibraryItem[]): Promise<void> {
  try {
    if (isTauri()) {
      await invoke("set_user_library", { items });
    } else {
      localStorage.setItem(USER_LIBRARY_KEY, JSON.stringify(items));
    }
  } catch (error) {
    console.error("Failed to save user library:", error);
  }
}

// Installs are serialized so concurrent saves (e.g. saving two libraries back-
// to-back) can't interleave their read-modify-write and lose items.
let installQueue: Promise<void> = Promise.resolve();

/**
 * Install library items: merge them into the persisted user library (deduped)
 * and notify any mounted canvas to merge them into the editor library.
 */
export function installLibraryItems(items: readonly LibraryItem[]): Promise<void> {
  if (!Array.isArray(items) || items.length === 0) {
    return Promise.resolve();
  }
  const task = installQueue.then(async () => {
    try {
      const current = await getUserLibrary();
      await setUserLibrary(mergeLibraryItems(current, items));
    } catch (error) {
      console.error("Failed to persist installed library items:", error);
    }
    notifyLibraryItemsInstalled(items);
  });
  installQueue = task.catch(() => {});
  return task;
}
