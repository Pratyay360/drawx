import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { LayoutHeader } from "@astryxdesign/core/Layout";
import { HStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ArrowLeft, Pencil, Save } from "lucide-react";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { updateCanvasTitle } from "../../services/tauri.ts";
import { useCanvasStore } from "../../stores/canvas.ts";

type CanvasHeaderProps = {
  title: string;
  titleInput: string;
  isEditingTitle: boolean;
  saveStatus: "saved" | "unsaved" | "saving";
  onTitleInputChange: (v: string) => void;
  onTitleKeyDown: (e: React.KeyboardEvent) => void;
  onStartEditTitle: () => void;
  onManualSave: () => void;
};

/**
 * Isolated header container subscribing to title and saveStatus so status
 * transitions and title typing never re-render the Excalidraw canvas subtree.
 */
export function CanvasHeaderContainer({ id }: { id: string | undefined }) {
  const title = useCanvasStore((s) => s.canvasData?.title || "Untitled");
  const titleInput = useCanvasStore((s) => s.titleInput);
  const isEditingTitle = useCanvasStore((s) => s.isEditingTitle);
  const saveStatus = useCanvasStore((s) => s.saveStatus);
  const setTitleInput = useCanvasStore((s) => s.setTitleInput);
  const setIsEditingTitle = useCanvasStore((s) => s.setIsEditingTitle);
  const save = useCanvasStore((s) => s.save);

  const handleTitleSave = useCallback(async () => {
    const trimmed = useCanvasStore.getState().titleInput.trim();
    if (!id) return;
    if (!trimmed) {
      const currentTitle = useCanvasStore.getState().canvasData?.title || "";
      setTitleInput(currentTitle);
      setIsEditingTitle(false);
      return;
    }
    try {
      await updateCanvasTitle(id, trimmed);
      const current = useCanvasStore.getState().canvasData;
      if (current) {
        useCanvasStore.setState({
          canvasData: { ...current, title: trimmed },
        });
      }
      setIsEditingTitle(false);
      globalThis.dispatchEvent(new Event("canvas-updated"));
    } catch (error) {
      console.error("Failed to update title:", error);
    }
  }, [id, setTitleInput, setIsEditingTitle]);

  const handleTitleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        void handleTitleSave();
      } else if (e.key === "Escape") {
        const currentTitle = useCanvasStore.getState().canvasData?.title || "";
        setTitleInput(currentTitle);
        setIsEditingTitle(false);
      }
    },
    [handleTitleSave, setTitleInput, setIsEditingTitle],
  );

  const handleStartEditTitle = useCallback(() => {
    setIsEditingTitle(true);
  }, [setIsEditingTitle]);

  const handleManualSave = useCallback(() => {
    if (id) void save(id);
  }, [id, save]);

  return (
    <CanvasHeader
      title={title}
      titleInput={titleInput}
      isEditingTitle={isEditingTitle}
      saveStatus={saveStatus}
      onTitleInputChange={setTitleInput}
      onTitleKeyDown={handleTitleKeyDown}
      onStartEditTitle={handleStartEditTitle}
      onManualSave={handleManualSave}
    />
  );
}

export function CanvasHeader({
  title,
  titleInput,
  isEditingTitle,
  saveStatus,
  onTitleInputChange,
  onTitleKeyDown,
  onStartEditTitle,
  onManualSave,
}: CanvasHeaderProps) {
  const navigate = useNavigate();
  return (
    <LayoutHeader hasDivider padding={2}>
      <HStack justify="between" align="center">
        <HStack gap={2} align="center">
          <IconButton
            label="Back to workspace"
            variant="ghost"
            icon={<Icon icon={ArrowLeft} size="sm" />}
            onClick={() => navigate("/")}
            tooltip="Back to workspace"
          />
          <Divider orientation="vertical" />
          {isEditingTitle ? (
            <TextInput
              label="Canvas title"
              isLabelHidden
              value={titleInput}
              onChange={onTitleInputChange}
              onKeyDown={onTitleKeyDown}
              hasAutoFocus
              size="sm"
              width={280}
            />
          ) : (
            <Button
              label={title || "Untitled"}
              variant="ghost"
              size="sm"
              icon={<Icon icon={Pencil} size="sm" />}
              onClick={onStartEditTitle}
              tooltip="Click to rename"
            />
          )}
        </HStack>

        <HStack gap={2} align="center">
          <Text type="supporting">
            {saveStatus === "saving" ? "Saving..." : saveStatus === "saved" ? "Saved" : "Unsaved"}
          </Text>
          <IconButton
            label="Save"
            variant="ghost"
            icon={<Icon icon={Save} size="sm" />}
            tooltip="Save"
            isLoading={saveStatus === "saving"}
            isDisabled={saveStatus === "saved"}
            onClick={onManualSave}
          />
        </HStack>
      </HStack>
    </LayoutHeader>
  );
}
