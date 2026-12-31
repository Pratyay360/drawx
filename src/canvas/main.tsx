import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Spinner } from "@astryxdesign/core/Spinner";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Sidebar } from "../components/sidebar.tsx";
import { setThemeState, useTheme } from "../hooks/use-theme.ts";
import { useWebMcpTools } from "../hooks/use-webmcp.ts";
import {
  deleteCanvas,
  listCanvases,
  loadCanvas,
  setMcpEnabled,
  updateCanvasTitle,
} from "../services/tauri.ts";
import { useCanvasStore } from "../stores/canvas.ts";
import { isThemeName } from "../themes/index.ts";
import { CanvasHeaderContainer } from "./components/CanvasHeader.tsx";
import { ExcalidrawEditor } from "./components/ExcalidrawEditor.tsx";
import { useCanvasData } from "./hooks/useCanvasData.ts";
import { useCanvasExports } from "./hooks/useCanvasExports.ts";
import { useLibraryPersistence } from "./hooks/useLibraryPersistence.ts";
import { useMcpSync } from "./hooks/useMcpSync.ts";

export function Canvas() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { mode } = useTheme();

  const {
    elements,
    appState,
    loading,
    loadError,
    isChangingCanvas,
    setExcalidrawAPI,
    fetchCanvas,
    handleExcalidrawChange,
  } = useCanvasData(id);

  useMcpSync(id);

  useWebMcpTools(() => {
    const tools: WebMCP.ModelContextTool[] = [];
    tools.push({
      name: "add_elements_to_canvas",
      description:
        "Add Excalidraw elements (shapes, text, arrows, etc.) to the currently open canvas. Pass an array of element objects. Use when the user wants to draw or add content to the canvas.",
      inputSchema: {
        type: "object",
        properties: {
          elements: {
            type: "array",
            items: { type: "object" },
            minItems: 1,
          },
        },
        required: ["elements"],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
        untrustedContentHint: false,
      },
      execute: async ({ elements }) => {
        const incoming = Array.isArray(elements) ? elements : [];
        if (incoming.length === 0) throw new Error("elements must be a non-empty array");
        const store = useCanvasStore.getState();
        const { elements: current } = store.getLatestScene();
        store.applyExternalScene([...current, ...incoming]);
        return `Added ${incoming.length} element(s) to the canvas.`;
      },
    });
    tools.push({
      name: "clear_canvas",
      description:
        "Clear all elements from the currently open canvas. Destructive. Use only when the user wants to empty the canvas.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: true,
        untrustedContentHint: false,
      },
      execute: async () => {
        useCanvasStore.getState().applyExternalScene([]);
        return "Cleared the canvas.";
      },
    });
    tools.push({
      name: "list_canvases",
      description:
        "List all saved canvases (drawings) in Drawx. Returns id, title, and last updated time.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: true,
        consequentialHint: false,
        untrustedContentHint: true,
      },
      execute: async () => {
        const all = await listCanvases();
        return all.map((c) => ({
          id: c.id,
          title: c.title,
          updatedAt: c.updatedAt,
        }));
      },
    });
    tools.push({
      name: "open_canvas",
      description:
        "Open an existing canvas by its id. Use when the user wants to view or edit a specific drawing.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: true,
        consequentialHint: false,
        untrustedContentHint: false,
      },
      execute: async ({ id: canvasId }) => {
        const canvas = await loadCanvas(String(canvasId));
        if (!canvas) throw new Error(`Canvas ${canvasId} not found`);
        navigate(`/canvas/${canvas.id}`);
        return `Opened canvas "${canvas.title}".`;
      },
    });
    if (id) {
      tools.push({
        name: "rename_canvas",
        description:
          "Rename the currently open canvas. Use when the user wants to change this drawing's title.",
        inputSchema: {
          type: "object",
          properties: { title: { type: "string" } },
          required: ["title"],
          additionalProperties: false,
        },
        annotations: {
          readOnlyHint: false,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: async ({ title }) => {
          const t = String(title ?? "").trim();
          if (!t) throw new Error("title is required");
          await updateCanvasTitle(id, t);
          useCanvasStore.getState().setTitleInput(t);
          useCanvasStore.setState((s) =>
            s.canvasData ? { canvasData: { ...s.canvasData, title: t } } : {},
          );
          globalThis.dispatchEvent(new Event("canvas-updated"));
          return `Renamed canvas to "${t}".`;
        },
      });
      tools.push({
        name: "delete_canvas",
        description:
          "Delete the currently open canvas. Permanent. Use only when the user clearly wants to remove this drawing.",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
        annotations: {
          readOnlyHint: false,
          consequentialHint: true,
          untrustedContentHint: false,
        },
        execute: async () => {
          await deleteCanvas(id);
          globalThis.dispatchEvent(new Event("canvas-updated"));
          navigate("/");
          return `Deleted canvas ${id}.`;
        },
      });
    }
    tools.push({
      name: "toggle_mcp_server",
      description:
        "Enable or disable the Drawx MCP server that lets external AI tools read and edit the active canvas.",
      inputSchema: {
        type: "object",
        properties: { enabled: { type: "boolean" } },
        required: ["enabled"],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
        untrustedContentHint: false,
      },
      execute: async ({ enabled }) => {
        const status = await setMcpEnabled(Boolean(enabled));
        if (!status) throw new Error("Failed to update MCP server state");
        return `MCP server is now ${status.running ? "running" : "stopped"} on port ${status.port}.`;
      },
    });
    tools.push({
      name: "set_theme",
      description: "Change the app theme. Use when the user wants a different visual theme.",
      inputSchema: {
        type: "object",
        properties: {
          theme: {
            type: "string",
            enum: ["butter", "neutral", "matcha", "stone", "y2k", "gothic"],
          },
        },
        required: ["theme"],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
        untrustedContentHint: false,
      },
      execute: async ({ theme }) => {
        if (!isThemeName(String(theme))) throw new Error("unknown theme");
        setThemeState({ name: String(theme) as never });
        return `Theme set to ${theme}.`;
      },
    });
    return tools;
  });

  const { handleLibraryChange, initialLibraryItems } = useLibraryPersistence();

  const { handleExportToJSON, handleImportFromJSON, handleExportToPNG, handleExportToSVG } =
    useCanvasExports();

  const sideNav = useMemo(() => <Sidebar />, []);

  if (loading) {
    return (
      <AppShell contentPadding={0} sideNav={sideNav}>
        <Center height="100%">
          <VStack gap={3} hAlign="center" className="dx-state-enter">
            <Spinner size="lg" aria-label="Loading drawing" />
            <VStack gap={1} hAlign="center">
              <Text weight="medium">Loading drawing…</Text>
              <Text type="supporting">This can take a moment.</Text>
            </VStack>
          </VStack>
        </Center>
      </AppShell>
    );
  }

  if (loadError) {
    return (
      <AppShell contentPadding={0} sideNav={sideNav}>
        <Center height="100%">
          <VStack gap={3} hAlign="center" maxWidth={400} className="dx-state-enter">
            <Text weight="medium">Could not load this drawing</Text>
            <Text type="supporting" justify="center">
              {loadError}
            </Text>
            <HStack gap={2}>
              <Button
                label="Try again"
                icon={<Icon icon={RotateCcw} size="sm" />}
                onClick={() => id && void fetchCanvas(id, true)}
              />
              <Button
                label="Back to workspace"
                variant="ghost"
                icon={<Icon icon={ArrowLeft} size="sm" />}
                onClick={() => navigate("/")}
              />
            </HStack>
          </VStack>
        </Center>
      </AppShell>
    );
  }

  return (
    <AppShell contentPadding={0} sideNav={sideNav}>
      <Layout
        height="fill"
        header={<CanvasHeaderContainer id={id} />}
        content={
          <LayoutContent isScrollable={false} padding={0}>
            <div className="relative h-full w-full min-h-0 overflow-hidden">
              <ExcalidrawEditor
                theme={mode}
                initialElements={elements}
                initialAppState={appState}
                initialLibraryItems={initialLibraryItems}
                onExcalidrawAPI={setExcalidrawAPI}
                onChange={handleExcalidrawChange}
                onLibraryChange={handleLibraryChange}
                onExportToJSON={handleExportToJSON}
                onImportFromJSON={handleImportFromJSON}
                onExportToPNG={handleExportToPNG}
                onExportToSVG={handleExportToSVG}
              />

              {isChangingCanvas && (
                <div className="dx-overlay">
                  <Spinner size="lg" aria-label="Loading drawing" />
                </div>
              )}
            </div>
          </LayoutContent>
        }
      />
    </AppShell>
  );
}
