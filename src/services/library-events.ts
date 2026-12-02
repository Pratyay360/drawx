import type { LibraryItem } from "@excalidraw/excalidraw/types";

const LIBRARY_CONFIG_UPDATED_EVENT = "library-config-updated";
const LIBRARY_ITEMS_INSTALLED_EVENT = "library-items-installed";
const LIBRARY_BROWSE_REQUESTED_EVENT = "library-browse-requested";

export function notifyLibraryConfigUpdated() {
  globalThis.dispatchEvent(new Event(LIBRARY_CONFIG_UPDATED_EVENT));
}

export function onLibraryConfigUpdated(callback: () => void): () => void {
  globalThis.addEventListener(LIBRARY_CONFIG_UPDATED_EVENT, callback);
  return () => globalThis.removeEventListener(LIBRARY_CONFIG_UPDATED_EVENT, callback);
}

export function notifyLibraryItemsInstalled(items: readonly LibraryItem[]) {
  globalThis.dispatchEvent(new CustomEvent(LIBRARY_ITEMS_INSTALLED_EVENT, { detail: items }));
}

/**
 * Ask the app to open the library browser modal, optionally at a specific
 * saved library's item view. Used by UI inside the Excalidraw panel.
 */
export function requestLibraryBrowse(libraryId: string | null): void {
  globalThis.dispatchEvent(
    new CustomEvent(LIBRARY_BROWSE_REQUESTED_EVENT, {
      detail: { libraryId },
    }),
  );
}

function parseBrowseRequest(event: Event): string | null {
  if (!(event instanceof CustomEvent)) return null;
  const detail = event.detail;
  if (detail === null || Object.prototype.toString.call(detail) !== "[object Object]") return null;
  // SAFETY: detail is verified as plain object via toString check; libraryId
  // is accessed via narrow cast and validated as string below, so the property
  // access and cast are sound.
  const libraryId = (detail as { libraryId: unknown }).libraryId;
  if (libraryId === null || libraryId === undefined) return null;
  if (Object.prototype.toString.call(libraryId) !== "[object String]") return null;
  // SAFETY: libraryId is verified as string via toString, so narrow cast to
  // string restores the domain type without widening to unknown.
  return libraryId as string;
}

export function onLibraryBrowseRequested(callback: (libraryId: string | null) => void): () => void {
  const handler = (event: Event) => {
    callback(parseBrowseRequest(event));
  };
  globalThis.addEventListener(LIBRARY_BROWSE_REQUESTED_EVENT, handler);
  return () => globalThis.removeEventListener(LIBRARY_BROWSE_REQUESTED_EVENT, handler);
}

/** Subscribe to libraries being installed/refreshed so canvases can merge them in. */
export function onLibraryItemsInstalled(
  callback: (items: readonly LibraryItem[]) => void,
): () => void {
  const handler = (event: Event) => {
    if (!(event instanceof CustomEvent)) return;
    const detail: unknown = event.detail;
    if (Array.isArray(detail)) callback(detail);
  };
  globalThis.addEventListener(LIBRARY_ITEMS_INSTALLED_EVENT, handler);
  return () => globalThis.removeEventListener(LIBRARY_ITEMS_INSTALLED_EVENT, handler);
}
