import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import {
  DefaultSidebar,
  Excalidraw,
  Sidebar as ExcalidrawSidebar,
  MainMenu,
  WelcomeScreen,
} from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  LibraryItem,
  LibraryItems,
} from "@excalidraw/excalidraw/types";
import { Download, FileCode, Image, Library, PenTool, Upload } from "lucide-react";
import { memo, useMemo } from "react";
import { LibraryPanelTab } from "../../components/library-panel-tab.tsx";
import type { ColorMode } from "../../hooks/use-theme.ts";

type ExcalidrawEditorProps = {
  theme: ColorMode;
  initialElements: ExcalidrawElement[];
  initialAppState: Partial<AppState>;
  initialLibraryItems: Promise<LibraryItems>;
  onExcalidrawAPI: (api: ExcalidrawImperativeAPI) => void;
  onChange: (
    elements: readonly import("@excalidraw/excalidraw/element/types").OrderedExcalidrawElement[],
    appState: AppState,
    files: BinaryFiles,
  ) => void;
  onLibraryChange: (items: readonly LibraryItem[]) => void;
  onExportToJSON: () => Promise<void>;
  onImportFromJSON: () => Promise<void>;
  onExportToPNG: () => Promise<void>;
  onExportToSVG: () => Promise<void>;
};

/**
 * Memoized Excalidraw host that keeps `initialData` and `children`
 * referentially stable so Excalidraw's internal React.memo never invalidates
 * during sketching, auto-saving, or title edits.
 */
export const ExcalidrawEditor = memo(function ExcalidrawEditor({
  theme,
  initialElements,
  initialAppState,
  initialLibraryItems,
  onExcalidrawAPI,
  onChange,
  onLibraryChange,
  onExportToJSON,
  onImportFromJSON,
  onExportToPNG,
  onExportToSVG,
}: ExcalidrawEditorProps) {
  const initialData = useMemo(
    () => ({
      elements: initialElements,
      appState: {
        ...initialAppState,
        viewBackgroundColor: initialAppState.viewBackgroundColor ?? "transparent",
      },
      libraryItems: initialLibraryItems,
    }),
    [initialElements, initialAppState, initialLibraryItems],
  );

  // Excalidraw's React.memo checks `prev.children !== next.children` by reference.
  const children = useMemo(
    () => (
      <>
        <MainMenu>
          <MainMenu.DefaultItems.ClearCanvas />
          <MainMenu.Separator />
          <MainMenu.Item onSelect={onExportToJSON} icon={<Icon icon={Download} size="sm" />}>
            Export File (.excalidraw)
          </MainMenu.Item>
          <MainMenu.Item onSelect={onImportFromJSON} icon={<Icon icon={Upload} size="sm" />}>
            Import File (.excalidraw)
          </MainMenu.Item>
          <MainMenu.Separator />
          <MainMenu.Item onSelect={onExportToPNG} icon={<Icon icon={Image} size="sm" />}>
            Export as PNG
          </MainMenu.Item>
          <MainMenu.Item onSelect={onExportToSVG} icon={<Icon icon={FileCode} size="sm" />}>
            Export as SVG
          </MainMenu.Item>
          <MainMenu.Separator />
          <MainMenu.DefaultItems.ChangeCanvasBackground />
          <MainMenu.DefaultItems.Help />
        </MainMenu>
        <WelcomeScreen>
          <WelcomeScreen.Center>
            <WelcomeScreen.Center.Logo>
              <Icon icon={PenTool} size="lg" />
            </WelcomeScreen.Center.Logo>
            <WelcomeScreen.Center.Heading>Drawx</WelcomeScreen.Center.Heading>
            <WelcomeScreen.Center.MenuItemHelp />
            <Text type="supporting" justify="center">
              Sketch, add icons, or use templates. Changes save automatically.
            </Text>
          </WelcomeScreen.Center>
        </WelcomeScreen>

        <DefaultSidebar>
          <DefaultSidebar.TabTriggers>
            <ExcalidrawSidebar.TabTrigger
              tab="drawx-libraries"
              title="Drawx libraries"
              aria-label="Drawx libraries"
            >
              <Icon icon={Library} size="sm" />
            </ExcalidrawSidebar.TabTrigger>
          </DefaultSidebar.TabTriggers>
          <ExcalidrawSidebar.Tab tab="drawx-libraries">
            <LibraryPanelTab />
          </ExcalidrawSidebar.Tab>
        </DefaultSidebar>
      </>
    ),
    [onExportToJSON, onImportFromJSON, onExportToPNG, onExportToSVG],
  );

  return (
    <Excalidraw
      excalidrawAPI={onExcalidrawAPI}
      theme={theme}
      initialData={initialData}
      onChange={onChange}
      onLibraryChange={onLibraryChange}
    >
      {children}
    </Excalidraw>
  );
});
