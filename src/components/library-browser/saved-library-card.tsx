import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { BookmarkX, Eye, Library, RefreshCw } from "lucide-react";
import { getLibraryAssetUrl } from "../../services/library-catalog.ts";
import { libraryItemCount, type SavedLibrary } from "../../services/library-types.ts";

function formatFetchedAt(fetchedAt: string | null): string {
  if (!fetchedAt) return "Content not downloaded";
  const date = new Date(fetchedAt);
  if (Number.isNaN(date.getTime())) return "Content not downloaded";
  return `Updated ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })}`;
}

type SavedLibraryCardProps = {
  library: SavedLibrary;
  isRefreshing: boolean;
  isRemoving: boolean;
  onRefresh: () => void;
  onBrowse: () => void;
  onRemove: () => void;
};

export function SavedLibraryCard({
  library,
  isRefreshing,
  isRemoving,
  onRefresh,
  onBrowse,
  onRemove,
}: SavedLibraryCardProps) {
  return (
    <Card padding={3}>
      <VStack gap={2}>
        <HStack gap={3} align="center">
          {library.preview ? (
            <img
              src={getLibraryAssetUrl(library.preview)}
              alt={`${library.name} preview`}
              className="h-10 w-20 shrink-0 rounded object-cover"
            />
          ) : (
            <Card variant="muted" width={80} height={40} padding={1}>
              <Center>
                <Icon icon={Library} size="sm" />
              </Center>
            </Card>
          )}
          <VStack gap={0} width="100%">
            <Text weight="medium" maxLines={1}>
              {library.name}
            </Text>
            <Text type="supporting">
              {libraryItemCount(library)} items · {formatFetchedAt(library.fetched_at)}
            </Text>
          </VStack>
        </HStack>
        <HStack gap={1}>
          <Button
            label="Refresh"
            variant="ghost"
            size="sm"
            icon={<Icon icon={RefreshCw} size="sm" />}
            isLoading={isRefreshing}
            isDisabled={isRemoving}
            onClick={onRefresh}
            tooltip="Download latest content"
          />
          <Button
            label="Browse"
            variant="ghost"
            size="sm"
            icon={<Icon icon={Eye} size="sm" />}
            isDisabled={isRefreshing || isRemoving}
            onClick={onBrowse}
            tooltip={`Browse items in ${library.name}`}
          />
          <Button
            label="Remove"
            variant="ghost"
            size="sm"
            icon={<Icon icon={BookmarkX} size="sm" />}
            isLoading={isRemoving}
            isDisabled={isRefreshing}
            onClick={onRemove}
            tooltip="Remove bookmark (items stay in your library panel)"
          />
        </HStack>
      </VStack>
    </Card>
  );
}
