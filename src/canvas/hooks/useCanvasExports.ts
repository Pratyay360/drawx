import { exportToBlob, exportToSvg } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { useCallback } from "react";
import { isTauri } from "../../services/tauri.ts";
import { useCanvasStore } from "../../stores/canvas.ts";
import { getPersistentAppState } from "../lib/canvasState.ts";

type UseCanvasExportsReturn = {
  handleExportToJSON: () => Promise<void>;
  handleImportFromJSON: () => Promise<void>;
  handleExportToPNG: () => Promise<void>;
  handleExportToSVG: () => Promise<void>;
};

function parseImportedFile(content: string): {
  elements: unknown;
  appState: Partial<AppState>;
} | null {
  try {
    const parsed: unknown = JSON.parse(content);
    if (parsed === null || Object.prototype.toString.call(parsed) !== "[object Object]")
      return null;
    // SAFETY: The preceding check guarantees that parsed is a non-null object.
    const obj = parsed as { elements: unknown; appState: unknown };
    const appState =
      obj.appState !== null && Object.prototype.toString.call(obj.appState) === "[object Object]"
        ? (obj.appState as Partial<AppState>)
        : {};
    return {
      elements: obj.elements,
      appState,
    };
  } catch {
    return null;
  }
}

export function useCanvasExports(): UseCanvasExportsReturn {
  const handleExportToJSON = useCallback(async () => {
    const { canvasData, getLatestScene } = useCanvasStore.getState();
    if (!canvasData) return;
    const { elements, appState } = getLatestScene();
    const exportData = {
      type: "excalidraw",
      version: 2,
      elements,
      appState,
    };
    const jsonString = JSON.stringify(exportData, null, 2);

    if (isTauri()) {
      try {
        const filePath = await save({
          title: "Export Drawing",
          defaultPath: `${canvasData.title || "untitled"}.excalidraw`,
          filters: [{ name: "Excalidraw Drawing", extensions: ["excalidraw", "json"] }],
        });
        if (filePath) {
          await writeTextFile(filePath, jsonString);
        }
        return;
      } catch (error) {
        console.error("Failed native JSON export:", error);
      }
    }

    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${canvasData.title || "untitled"}.excalidraw`;
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportFromJSON = useCallback(async () => {
    const applyImported = (content: string) => {
      const imported = parseImportedFile(content);
      if (imported && Array.isArray(imported.elements)) {
        const store = useCanvasStore.getState();
        if (store.excalidrawAPI) {
          const importedAppState = getPersistentAppState(imported.appState);
          store.applyExternalScene(imported.elements as ExcalidrawElement[], importedAppState);
        }
      } else {
        alert("Invalid Excalidraw file structure.");
      }
    };

    if (isTauri()) {
      try {
        const filePath = await open({
          title: "Import Drawing",
          filters: [{ name: "Excalidraw Drawing", extensions: ["excalidraw", "json"] }],
        });
        if (!filePath) return;
        const content = await readTextFile(filePath);
        applyImported(content);
        return;
      } catch (error) {
        console.error("Failed native JSON import:", error);
      }
    }

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.excalidraw";
    input.onchange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const result = event.target?.result as string;
          applyImported(result);
        } catch (err) {
          console.error("Failed to parse imported file:", err);
          alert("Failed to parse the imported file.");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, []);

  const handleExportToPNG = useCallback(async () => {
    const { excalidrawAPI, canvasData } = useCanvasStore.getState();
    if (!excalidrawAPI || !canvasData) return;
    try {
      const currentElements = excalidrawAPI.getSceneElements();
      const currentAppState = excalidrawAPI.getAppState();
      const isTransparent =
        currentAppState.viewBackgroundColor === "transparent" ||
        !currentAppState.viewBackgroundColor;
      const blob = await exportToBlob({
        elements: currentElements,
        appState: {
          ...currentAppState,
          exportBackground: currentAppState.exportBackground ?? !isTransparent,
          viewBackgroundColor: currentAppState.viewBackgroundColor || "transparent",
        },
        mimeType: "image/png",
        exportPadding: 15,
      });

      if (isTauri()) {
        try {
          const filePath = await save({
            title: "Export PNG",
            defaultPath: `${canvasData.title || "drawing"}.png`,
            filters: [{ name: "PNG Image", extensions: ["png"] }],
          });
          if (filePath) {
            const arrayBuffer = await blob.arrayBuffer();
            await writeFile(filePath, new Uint8Array(arrayBuffer));
          }
          return;
        } catch (error) {
          console.error("Failed native PNG export:", error);
        }
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${canvasData.title}.png`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export PNG:", error);
    }
  }, []);

  const handleExportToSVG = useCallback(async () => {
    const { excalidrawAPI, canvasData } = useCanvasStore.getState();
    if (!excalidrawAPI || !canvasData) return;
    try {
      const currentElements = excalidrawAPI.getSceneElements();
      const currentAppState = excalidrawAPI.getAppState();
      const isTransparent =
        currentAppState.viewBackgroundColor === "transparent" ||
        !currentAppState.viewBackgroundColor;
      const svg = await exportToSvg({
        elements: currentElements,
        appState: {
          ...currentAppState,
          exportBackground: currentAppState.exportBackground ?? !isTransparent,
          viewBackgroundColor: currentAppState.viewBackgroundColor || "transparent",
        },
        exportPadding: 15,
      });
      const svgString = new XMLSerializer().serializeToString(svg);

      if (isTauri()) {
        try {
          const filePath = await save({
            title: "Export SVG",
            defaultPath: `${canvasData.title || "drawing"}.svg`,
            filters: [{ name: "SVG Vector Image", extensions: ["svg"] }],
          });
          if (filePath) {
            await writeTextFile(filePath, svgString);
          }
          return;
        } catch (error) {
          console.error("Failed native SVG export:", error);
        }
      }

      const blob = new Blob([svgString], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${canvasData.title || "drawing"}.svg`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export SVG:", error);
    }
  }, []);

  return {
    handleExportToJSON,
    handleImportFromJSON,
    handleExportToPNG,
    handleExportToSVG,
  };
}
