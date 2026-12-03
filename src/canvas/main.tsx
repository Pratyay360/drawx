import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Sidebar } from "../components/sidebar.tsx";
import { useTheme } from "../hooks/use-theme.ts";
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

	const { handleLibraryChange, initialLibraryItems } = useLibraryPersistence();

	const {
		handleExportToJSON,
		handleImportFromJSON,
		handleExportToPNG,
		handleExportToSVG,
	} = useCanvasExports();

	const sideNav = useMemo(() => <Sidebar />, []);

	if (loading) {
		return (
			<AppShell contentPadding={0} sideNav={sideNav}>
				<Center height="100%">
					<VStack gap={2} hAlign="center">
						<Icon icon={Loader2} size="lg" />
						<Text type="supporting">Loading canvas…</Text>
						<Text type="supporting">Slow network — hang tight</Text>
					</VStack>
				</Center>
			</AppShell>
		);
	}

	if (loadError) {
		return (
			<AppShell contentPadding={0} sideNav={sideNav}>
				<Center height="100%">
					<VStack gap={3} hAlign="center" maxWidth={400}>
						<Text weight="medium">Failed to load canvas</Text>
						<Text type="supporting" justify="center">
							{loadError}
						</Text>
						<HStack gap={2}>
							<Button
								label="Retry"
								icon={<Icon icon={Loader2} size="sm" />}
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
								<Center height="100%">
									<Icon icon={Loader2} size="lg" />
								</Center>
							)}
						</div>
					</LayoutContent>
				}
			/>
		</AppShell>
	);
}
