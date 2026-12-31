import { Center } from "@astryxdesign/core/Center";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Spinner } from "@astryxdesign/core/Spinner";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  fetchLibraries,
  fetchLibraryContent,
  searchLibraries,
  toLibraryItems,
} from "../services/library-catalog.ts";
import { onLibraryConfigUpdated } from "../services/library-events.ts";
import {
  getSavedLibraries,
  installLibraryItems,
  removeLibraryFromConfig,
  saveLibraryContent,
  saveLibraryToConfig,
} from "../services/library-storage.ts";
import type { ExcalidrawLibrary, SavedLibrary } from "../services/library-types.ts";
import { LibraryCatalogTable } from "./library-browser/library-catalog-table.tsx";
import { SavedLibraryCard } from "./library-browser/saved-library-card.tsx";
import { LibraryItemBrowser } from "./library-item-browser.tsx";

interface LibraryBrowserProps {
  onLibrarySelect?: (library: ExcalidrawLibrary) => void;
  initialBrowseId?: string | null;
  source?: "sidebar" | "canvas";
}

export function LibraryBrowser({
  onLibrarySelect,
  initialBrowseId = null,
  source = "canvas",
}: LibraryBrowserProps) {
  const [libraries, setLibraries] = useState<ExcalidrawLibrary[]>([]);
  const [filteredLibraries, setFilteredLibraries] = useState<ExcalidrawLibrary[]>([]);
  const [savedLibraries, setSavedLibraries] = useState<SavedLibrary[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [browsingId, setBrowsingId] = useState<string | null>(initialBrowseId);
  const [pendingBrowseId, setPendingBrowseId] = useState<string | null>(initialBrowseId);

  const refreshSaved = useCallback(async () => {
    const saved = await getSavedLibraries();
    setSavedLibraries(saved);
    setSavedLoaded(true);
  }, []);

  useEffect(() => {
    if (pendingBrowseId == null) return;
    if (savedLibraries.some((lib) => lib.id === pendingBrowseId)) {
      setBrowsingId(pendingBrowseId);
      setPendingBrowseId(null);
    } else if (savedLoaded) {
      // The library isn't saved anymore — fall back to the main view.
      setPendingBrowseId(null);
    }
  }, [pendingBrowseId, savedLibraries, savedLoaded]);

  useEffect(() => {
    fetchLibraries().then((libs) => {
      setLibraries(libs);
      setFilteredLibraries(libs);
      setLoading(false);
    });
    refreshSaved();
    return onLibraryConfigUpdated(() => {
      refreshSaved();
    });
  }, [refreshSaved]);

  useEffect(() => {
    if (searchQuery) {
      setFilteredLibraries(searchLibraries(libraries, searchQuery));
    } else {
      setFilteredLibraries(libraries);
    }
  }, [searchQuery, libraries]);

  const isSaved = useCallback(
    (libraryId: string) => savedLibraries.some((lib) => lib.id === libraryId),
    [savedLibraries],
  );

  async function handleToggleSave(library: ExcalidrawLibrary) {
    if (isSaved(library.id)) {
      try {
        await removeLibraryFromConfig(library.id);
        setSavedLibraries((prev) => prev.filter((lib) => lib.id !== library.id));
      } catch (error) {
        console.error("Failed to remove library from config:", error);
      }
      return;
    }

    setSavingId(library.id);
    try {
      const saved: SavedLibrary = {
        id: library.id,
        name: library.name,
        description: library.description,
        authors: library.authors,
        source: library.source,
        preview: library.preview,
        created: library.created,
        updated: library.updated,
        version: library.version,
        item_names: library.itemNames || [],
        items: [],
        fetched_at: null,
      };
      await saveLibraryToConfig(saved);
      setSavedLibraries((prev) => [...prev.filter((lib) => lib.id !== library.id), saved]);
      const content = await fetchLibraryContent(library);
      if (content) {
        const items = toLibraryItems(content, library.id);
        await saveLibraryContent(library.id, library.itemNames || [], items);
        await installLibraryItems(items);
        await refreshSaved();
      }
    } catch (error) {
      console.error("Failed to save library to config:", error);
    } finally {
      setSavingId(null);
    }
  }

  async function handleRefreshLibrary(saved: SavedLibrary) {
    setRefreshingId(saved.id);
    try {
      const catalogLibrary = libraries.find((lib) => lib.id === saved.id);
      const library: ExcalidrawLibrary = catalogLibrary ?? {
        id: saved.id,
        name: saved.name,
        description: saved.description,
        authors: saved.authors,
        source: saved.source,
        preview: saved.preview,
        created: saved.created,
        updated: saved.updated,
        version: saved.version,
      };
      const content = await fetchLibraryContent(library);
      if (content) {
        const items = toLibraryItems(content, saved.id);
        await saveLibraryContent(saved.id, library.itemNames || [], items);
        await installLibraryItems(items);
      }
      await refreshSaved();
    } catch (error) {
      console.error("Failed to refresh library:", error);
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleRemoveLibrary(saved: SavedLibrary) {
    setRemovingId(saved.id);
    try {
      await removeLibraryFromConfig(saved.id);
      setSavedLibraries((prev) => prev.filter((lib) => lib.id !== saved.id));
    } catch (error) {
      console.error("Failed to remove library from config:", error);
    } finally {
      setRemovingId(null);
    }
  }

  const browsingLibrary = savedLibraries.find((lib) => lib.id === browsingId) ?? null;

  if (loading || (pendingBrowseId != null && !savedLoaded)) {
    return (
      <Center className="dx-state-enter">
        <Spinner size="lg" aria-label="Loading libraries" />
      </Center>
    );
  }

  if (browsingLibrary) {
    return (
      <LibraryItemBrowser
        library={browsingLibrary}
        source={source}
        onBack={() => setBrowsingId(null)}
        onRefreshContent={() => handleRefreshLibrary(browsingLibrary)}
      />
    );
  }

  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={2}>Excalidraw Libraries</Heading>
        <Text type="supporting">
          Save a library to download its components into your library panel — they stay available
          offline
        </Text>
      </VStack>

      {savedLibraries.length > 0 && (
        <Section>
          <HStack gap={2} vAlign="center">
            <Heading level={3}>Saved libraries</Heading>
            <Text type="supporting">({savedLibraries.length})</Text>
          </HStack>
          <Grid columns={{ minWidth: 260, max: 3 }} gap={3}>
            {savedLibraries.map((saved) => (
              <SavedLibraryCard
                key={saved.id}
                library={saved}
                isRefreshing={refreshingId === saved.id}
                isRemoving={removingId === saved.id}
                onRefresh={() => handleRefreshLibrary(saved)}
                onBrowse={() => setBrowsingId(saved.id)}
                onRemove={() => handleRemoveLibrary(saved)}
              />
            ))}
          </Grid>
        </Section>
      )}

      <Section>
        <Heading level={3}>Browse libraries</Heading>
        <TextInput
          label="Search libraries"
          isLabelHidden
          placeholder="Search libraries..."
          value={searchQuery}
          onChange={setSearchQuery}
          startIcon={Search}
          hasClear
          width={320}
        />
        <LibraryCatalogTable
          libraries={filteredLibraries}
          savedLibraries={savedLibraries}
          savingId={savingId}
          onSelect={onLibrarySelect}
          onToggleSave={handleToggleSave}
        />

        {filteredLibraries.length === 0 && (
          <Text type="supporting" justify="center">
            No libraries found matching your search.
          </Text>
        )}

        <Text type="supporting">
          {filteredLibraries.length} of {libraries.length} libraries · {savedLibraries.length} saved
        </Text>
      </Section>
    </VStack>
  );
}
