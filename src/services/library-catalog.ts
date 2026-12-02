import { restoreLibraryItems } from "@excalidraw/excalidraw";
import type { LibraryItem, LibraryItems } from "@excalidraw/excalidraw/types";
import type { ExcalidrawLibrary } from "./library-types.ts";

type ExcalidrawLibraryFile = {
  type?: string;
  libraryItems?: unknown;
  library?: unknown;
};

const LIBRARIES_API_URL = "https://libraries.excalidraw.com/libraries.json";

export function getLibraryAssetUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `https://libraries.excalidraw.com/libraries/${path}`;
}

export async function fetchLibraries(): Promise<ExcalidrawLibrary[]> {
  try {
    const response = await fetch(LIBRARIES_API_URL);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    // SAFETY: Libraries endpoint returns ExcalidrawLibrary[] JSON shape validated by
    // the backend contract; call site treats items as read-only and never mutates
    // raw fields without further validation. Network failure is handled via catch.
    return (await response.json()) as ExcalidrawLibrary[];
  } catch (error) {
    console.error("Failed to fetch libraries:", error);
    return [];
  }
}

export async function fetchLibraryContent(
  library: ExcalidrawLibrary,
): Promise<ExcalidrawLibraryFile | null> {
  const contentUrl = getLibraryAssetUrl(library.source);
  try {
    const response = await fetch(contentUrl);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    // SAFETY: Excalidraw library files conform to ExcalidrawLibraryFile shape;
    // toLibraryItems validates the inner payload before use and returns [] on mismatch.
    return (await response.json()) as ExcalidrawLibraryFile;
  } catch (error) {
    console.error(`Failed to fetch library content for ${library.name}:`, error);
    return null;
  }
}

function hashString(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Normalize a fetched `.excalidrawlib` payload into Excalidraw v2 library items.
 * Item ids are content-addressed (`<libraryId>-<hash of element ids>`) so
 * re-merging the same content never duplicates items, persisted content stays
 * stable across refetches, and upstream reordering of items doesn't shift ids.
 */
export function toLibraryItems(
  content: ExcalidrawLibraryFile | null | undefined,
  libraryId: string,
): LibraryItem[] {
  const raw = content?.libraryItems ?? content?.library;
  if (!Array.isArray(raw)) return [];
  try {
    // SAFETY: restoreLibraryItems with "published" flag is documented to return
    // LibraryItems when given an array payload. We guard Array.isArray(raw) above
    // and catch on malformed element shapes, so the assertion narrows to the
    // library domain type without widening to unknown.
    const restored = restoreLibraryItems(raw, "published") as LibraryItems;
    return restored.map((item) => {
      const elementIds = (item.elements || [])
        .map((element) => element.id)
        .sort()
        .join(",");
      const suffix = elementIds ? hashString(elementIds) : hashString(`${libraryId}${item.id}`);
      return { ...item, id: `${libraryId}-${suffix}` };
    });
  } catch (error) {
    console.error("Failed to normalize library items:", error);
    return [];
  }
}

export function searchLibraries(
  libraries: ExcalidrawLibrary[],
  query: string,
): ExcalidrawLibrary[] {
  const lowerQuery = query.toLowerCase();
  return libraries.filter(
    (lib) =>
      lib.name.toLowerCase().includes(lowerQuery) ||
      lib.description.toLowerCase().includes(lowerQuery) ||
      lib.authors.some((author) => author.name.toLowerCase().includes(lowerQuery)),
  );
}
