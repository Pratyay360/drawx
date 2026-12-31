import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import {
	SegmentedControl,
	SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import {
	FileText,
	Grid2x2,
	List,
	Loader2,
	PenTool,
	Plus,
	Search,
} from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sidebar } from "../../components/sidebar.tsx";
import { setThemeState } from "../../hooks/use-theme.ts";
import { useWebMcpTools } from "../../hooks/use-webmcp.ts";
import {
	fetchLibraries,
	searchLibraries,
} from "../../services/library-catalog.ts";
import {
	createCanvas,
	deleteCanvas,
	listCanvases,
	loadCanvas,
	setMcpEnabled,
	updateCanvasTitle,
} from "../../services/tauri.ts";
import { useDashboardStore, type ViewMode } from "../../stores/dashboard.ts";
import { isThemeName } from "../../themes/index.ts";
import { CanvasGrid } from "./components/CanvasGrid.tsx";
import { CanvasTable } from "./components/CanvasTable.tsx";
import { useDashboardData } from "./hooks/useDashboardData.ts";

function isViewMode(value: string): value is ViewMode {
	return value === "grid" || value === "list";
}

function parseViewMode(value: string): ViewMode {
	return isViewMode(value) ? value : "grid";
}

function _parseFileInput(value: File | File[] | null | undefined): File | null {
	if (value === null || value === undefined) return null;
	if (value instanceof File) return value;
	if (Array.isArray(value) && value[0] instanceof File) return value[0];
	return null;
}

export function Dashboard() {
	const [name, setName] = useState("");
	const { canvases, isLoading, loadError, reload } = useDashboardData();
	const navigate = useNavigate();

	// Store state
	const searchQuery = useDashboardStore((s) => s.searchQuery);
	const viewMode = useDashboardStore((s) => s.viewMode);
	const editingId = useDashboardStore((s) => s.editingId);
	const editTitle = useDashboardStore((s) => s.editTitle);
	const deletingId = useDashboardStore((s) => s.deletingId);
	const isCreating = useDashboardStore((s) => s.isCreating);

	// Store actions
	const createNewCanvas = useDashboardStore((s) => s.createNewCanvas);
	const deleteCanvasById = useDashboardStore((s) => s.deleteCanvasById);
	const renameCanvas = useDashboardStore((s) => s.renameCanvas);
	const setSearchQuery = useDashboardStore((s) => s.setSearchQuery);
	const setViewMode = useDashboardStore((s) => s.setViewMode);
	const startEditing = useDashboardStore((s) => s.startEditing);
	const cancelEditing = useDashboardStore((s) => s.cancelEditing);
	const setEditTitle = useDashboardStore((s) => s.setEditTitle);

	const handleCreateCanvas = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			if (!name.trim()) return;
			const newCanvas = await createNewCanvas(name.trim());
			setName("");
			navigate(`/canvas/${newCanvas.id}`);
		},
		[name, navigate, createNewCanvas],
	);

	const handleQuickCreate = useCallback(async () => {
		const now = new Date();
		const title = now.toLocaleDateString(undefined, {
			month: "short",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		});
		const newCanvas = await createNewCanvas(title);
		navigate(`/canvas/${newCanvas.id}`);
	}, [navigate, createNewCanvas]);

	const handleDeleteCanvas = useCallback(
		async (canvasId: string, e: React.MouseEvent) => {
			e.preventDefault();
			e.stopPropagation();
			await deleteCanvasById(canvasId);
		},
		[deleteCanvasById],
	);

	const handleStartEditing = useCallback(
		(canvasId: string, currentTitle: string, e: React.MouseEvent) => {
			e.stopPropagation();
			startEditing(canvasId, currentTitle);
		},
		[startEditing],
	);

	const handleRename = useCallback(
		async (canvasId: string, e?: React.FormEvent) => {
			if (e) e.preventDefault();
			const currentEditTitle = useDashboardStore.getState().editTitle;
			await renameCanvas(canvasId, currentEditTitle);
		},
		[renameCanvas],
	);

	const handleTitleKeyDown = useCallback(
		(canvasId: string, e: React.KeyboardEvent) => {
			if (e.key === "Enter") {
				void handleRename(canvasId);
			} else if (e.key === "Escape") {
				cancelEditing();
			}
		},
		[handleRename, cancelEditing],
	);

	const handleSelectCanvas = useCallback(
		(canvasId: string, currentEditingId: string | null) => {
			if (currentEditingId !== canvasId) navigate(`/canvas/${canvasId}`);
		},
		[navigate],
	);

	useWebMcpTools(() => [
		{
			name: "list_canvases",
			description:
				"List all saved canvases (drawings) in Drawx. Returns id, title, and last updated time. Use when the user asks what drawings exist or wants to find a canvas.",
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
		},
		{
			name: "search_canvases",
			description:
				"Filter the dashboard canvas list by a text query matching canvas titles. Updates the visible list. Use when the user wants to find a drawing by name.",
			inputSchema: {
				type: "object",
				properties: { query: { type: "string" } },
				required: ["query"],
				additionalProperties: false,
			},
			annotations: {
				readOnlyHint: true,
				consequentialHint: false,
				untrustedContentHint: false,
			},
			execute: async ({ query }) => {
				const q = String(query ?? "").trim();
				useDashboardStore.getState().setSearchQuery(q);
				const all = await listCanvases();
				const filtered = all.filter((c) =>
					c.title.toLowerCase().includes(q.toLowerCase()),
				);
				return filtered.map((c) => ({
					id: c.id,
					title: c.title,
					updatedAt: c.updatedAt,
				}));
			},
		},
		{
			name: "create_canvas",
			description:
				"Create a new canvas (drawing) with the given title and open it. Use when the user wants to start a new drawing.",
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
				const canvas = await createCanvas(t);
				useDashboardStore.getState().reload();
				navigate(`/canvas/${canvas.id}`);
				return `Created and opened canvas "${canvas.title}" (id: ${canvas.id}).`;
			},
		},
		{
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
			execute: async ({ id }) => {
				const canvas = await loadCanvas(String(id));
				if (!canvas) throw new Error(`Canvas ${id} not found`);
				navigate(`/canvas/${canvas.id}`);
				return `Opened canvas "${canvas.title}".`;
			},
		},
		{
			name: "delete_canvas",
			description:
				"Delete a canvas by its id. This is permanent. Use only when the user clearly wants to remove a drawing.",
			inputSchema: {
				type: "object",
				properties: { id: { type: "string" } },
				required: ["id"],
				additionalProperties: false,
			},
			annotations: {
				readOnlyHint: false,
				consequentialHint: true,
				untrustedContentHint: false,
			},
			execute: async ({ id }) => {
				await deleteCanvas(String(id));
				useDashboardStore.getState().reload();
				return `Deleted canvas ${id}.`;
			},
		},
		{
			name: "rename_canvas",
			description:
				"Rename a canvas by its id. Use when the user wants to change a drawing's title.",
			inputSchema: {
				type: "object",
				properties: { id: { type: "string" }, title: { type: "string" } },
				required: ["id", "title"],
				additionalProperties: false,
			},
			annotations: {
				readOnlyHint: false,
				consequentialHint: false,
				untrustedContentHint: false,
			},
			execute: async ({ id, title }) => {
				const t = String(title ?? "").trim();
				if (!t) throw new Error("title is required");
				await updateCanvasTitle(String(id), t);
				useDashboardStore.getState().reload();
				return `Renamed canvas ${id} to "${t}".`;
			},
		},
		{
			name: "toggle_mcp_server",
			description:
				"Enable or disable the Drawx MCP server that lets external AI tools read and edit the active canvas. Use when the user wants to turn MCP access on or off.",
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
		},
		{
			name: "search_libraries",
			description:
				"Search the public Excalidraw library catalog by name, description, or author. Returns matching libraries. Use when the user wants to find reusable shape libraries.",
			inputSchema: {
				type: "object",
				properties: { query: { type: "string" } },
				required: ["query"],
				additionalProperties: false,
			},
			annotations: {
				readOnlyHint: true,
				consequentialHint: false,
				untrustedContentHint: true,
			},
			execute: async ({ query }) => {
				const libs = await fetchLibraries();
				const filtered = searchLibraries(libs, String(query ?? ""));
				return filtered.slice(0, 20).map((l) => ({
					id: l.id,
					name: l.name,
					description: l.description,
					source: l.source,
				}));
			},
		},
		{
			name: "set_theme",
			description:
				"Change the app theme. Use when the user wants a different visual theme.",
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
		},
	]);

	const filteredCanvases = canvases.filter((canvas) =>
		canvas.title.toLowerCase().includes(searchQuery.toLowerCase()),
	);

	return (
		<AppShell contentPadding={4} sideNav={<Sidebar />}>
			<VStack gap={5} maxWidth={960}>
				<HStack justify="between" align="center">
					<VStack gap={1}>
						<Heading level={1}>Drawings</Heading>
						<Text type="supporting">
							{canvases.length === 0
								? "Create your first drawing to get started."
								: `${canvases.length} ${canvases.length === 1 ? "drawing" : "drawings"} · your canvases`}
						</Text>
					</VStack>
					<HStack gap={2} align="center">
						<SegmentedControl
							value={viewMode}
							onChange={(value) => setViewMode(parseViewMode(value))}
							label="Canvas view mode"
							size="sm"
						>
							<SegmentedControlItem
								value="grid"
								label="Grid view"
								isLabelHidden
								icon={<Icon icon={Grid2x2} size="sm" />}
							/>
							<SegmentedControlItem
								value="list"
								label="List view"
								isLabelHidden
								icon={<Icon icon={List} size="sm" />}
							/>
						</SegmentedControl>
						<Button
							label="New canvas"
							icon={<Icon icon={Plus} size="sm" />}
							onClick={handleQuickCreate}
							isLoading={isCreating}
						/>
					</HStack>
				</HStack>

				<form onSubmit={handleCreateCanvas}>
					<HStack gap={2}>
						<TextInput
							label="New drawing name"
							isLabelHidden
							placeholder="New drawing name..."
							value={name}
							onChange={setName}
							isDisabled={isCreating}
							width={320}
						/>
						<Button
							label={isCreating ? "Creating..." : "Create"}
							type="submit"
							isDisabled={isCreating || !name.trim()}
							isLoading={isCreating}
						/>
					</HStack>
				</form>

				<HStack gap={2} align="center">
					<TextInput
						label="Search drawings"
						isLabelHidden
						placeholder="Search..."
						value={searchQuery}
						onChange={setSearchQuery}
						startIcon={Search}
						hasClear
						width={256}
					/>
					{filteredCanvases.length !== canvases.length && (
						<Text type="supporting">
							{filteredCanvases.length} of {canvases.length}
						</Text>
					)}
				</HStack>

				<FileInput
					label="Import drawing"
					accept=".json,.drawx"
					description="Supports .json or .drawx files"
					maxSize={10 * 1024 * 1024}
					mode="dropzone"
					placeholder="Drop a drawing file here"
					width={480}
					value={null}
					onChange={() => {}}
				/>

				{isLoading && canvases.length === 0 ? (
					<Card variant="muted" padding={6}>
						<Center>
							<VStack gap={2} hAlign="center">
								<Icon icon={Loader2} size="lg" />
								<Text type="supporting">Loading drawings…</Text>
								<Text type="supporting">Slow network — hang tight</Text>
							</VStack>
						</Center>
					</Card>
				) : loadError ? (
					<Card variant="muted" padding={6}>
						<Center>
							<VStack gap={3} hAlign="center" maxWidth={400}>
								<Text weight="medium">Failed to load drawings</Text>
								<Text type="supporting" justify="center">
									{loadError}
								</Text>
								<Button
									label="Retry"
									icon={<Icon icon={Loader2} size="sm" />}
									onClick={reload}
								/>
								{canvases.length > 0 && (
									<Text type="supporting">Showing cached drawings below</Text>
								)}
							</VStack>
						</Center>
					</Card>
				) : filteredCanvases.length > 0 ? (
					<>
						{isLoading && (
							<HStack gap={2} align="center">
								<Icon icon={Loader2} size="sm" />
								<Text type="supporting">Refreshing…</Text>
							</HStack>
						)}
						{viewMode === "grid" ? (
							<CanvasGrid
								canvases={filteredCanvases}
								editingId={editingId}
								editTitle={editTitle}
								deletingId={deletingId}
								onSelect={handleSelectCanvas}
								onStartEdit={handleStartEditing}
								onDelete={handleDeleteCanvas}
								onEditTitleChange={setEditTitle}
								onTitleKeyDown={handleTitleKeyDown}
								onRename={(canvasId) => void handleRename(canvasId)}
								onCancelEdit={cancelEditing}
							/>
						) : (
							<CanvasTable
								canvases={filteredCanvases}
								editingId={editingId}
								editTitle={editTitle}
								deletingId={deletingId}
								onSelect={handleSelectCanvas}
								onStartEdit={handleStartEditing}
								onDelete={handleDeleteCanvas}
								onEditTitleChange={setEditTitle}
								onTitleKeyDown={handleTitleKeyDown}
								onRename={(canvasId) => void handleRename(canvasId)}
								onCancelEdit={cancelEditing}
							/>
						)}
					</>
				) : canvases.length === 0 ? (
					<Card variant="muted" padding={6}>
						<Center>
							<VStack gap={3} hAlign="center">
								<Icon icon={PenTool} size="lg" />
								<VStack gap={1} hAlign="center">
									<Text weight="medium">No drawings yet</Text>
									<Text type="supporting">
										Start sketching — changes save automatically.
									</Text>
								</VStack>
								<Button
									label="Create your first drawing"
									icon={<Icon icon={Plus} size="sm" />}
									onClick={handleQuickCreate}
									isLoading={isCreating}
								/>
							</VStack>
						</Center>
					</Card>
				) : (
					<Center>
						<VStack gap={3} hAlign="center">
							<Icon icon={FileText} size="lg" />
							<Text type="supporting">
								No results for &quot;{searchQuery}&quot;
							</Text>
							<Button
								label="Clear search"
								variant="ghost"
								size="sm"
								onClick={() => setSearchQuery("")}
							/>
						</VStack>
					</Center>
				)}
			</VStack>
		</AppShell>
	);
}
