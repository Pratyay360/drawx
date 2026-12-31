import type { LibraryItem } from "@excalidraw/excalidraw/types";

export type ExcalidrawLibrary = {
  name: string;
  description: string;
  authors: { name: string; url?: string }[];
  source: string;
  preview: string;
  created: string;
  updated: string;
  version: number;
  id: string;
  itemNames?: string[];
};

export type SavedLibrary = {
  id: string;
  name: string;
  description: string;
  authors: { name: string; url?: string }[];
  source: string;
  preview: string;
  created: string;
  updated: string;
  version: number;
  item_names: string[];
  /** Normalized v2 library items persisted to disk (empty until content is fetched). */
  items: LibraryItem[];
  /** ISO timestamp of the last successful content fetch, or null. */
  fetched_at: string | null;
};

/** Number of items shown for a saved library (names first, content as fallback). */
export function libraryItemCount(library: SavedLibrary | null | undefined): number {
  if (!library) return 0;
  if (Array.isArray(library.item_names) && library.item_names.length > 0) {
    return library.item_names.length;
  }
  return Array.isArray(library.items) ? library.items.length : 0;
}
