import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { SideNavItem } from "@astryxdesign/core/SideNav";
import { FileText, Loader2, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import type { Canvas } from "../../services/tauri.ts";

type CanvasNavItemProps = {
  canvas: Canvas;
  isSelected: boolean;
  isDeleting: boolean;
  onDelete: (event: React.MouseEvent) => void;
};

export function CanvasNavItem({ canvas, isSelected, isDeleting, onDelete }: CanvasNavItemProps) {
  return (
    <SideNavItem
      label={canvas.title}
      icon={FileText}
      href={`/canvas/${canvas.id}`}
      as={Link}
      isSelected={isSelected}
      endContent={
        isDeleting ? (
          <Icon icon={Loader2} size="sm" />
        ) : (
          <IconButton
            label="Delete canvas"
            variant="ghost"
            size="sm"
            icon={<Icon icon={Trash2} size="sm" />}
            onClick={onDelete}
          />
        )
      }
    />
  );
}
