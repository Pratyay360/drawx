import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";

export type ElementSignature = {
	id: string;
	version: number;
};

export function areElementsEqual(
	a: ElementSignature[],
	b: ElementSignature[],
): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (a[i].id !== b[i].id || a[i].version !== b[i].version) {
			return false;
		}
	}
	return true;
}

/**
 * Compares live Excalidraw elements against a cached signature list without
 * allocating intermediate objects on every pointermove/onChange event.
 */
export function haveElementsChanged(
	elements: readonly ExcalidrawElement[],
	prev: readonly ElementSignature[],
): boolean {
	if (elements.length !== prev.length) return true;
	for (let i = 0; i < elements.length; i++) {
		if (
			elements[i].id !== prev[i].id ||
			elements[i].version !== prev[i].version
		) {
			return true;
		}
	}
	return false;
}

/**
 * Updates `target` in place to match `elements`, reusing existing signature
 * entries where possible to minimize GC pressure during continuous drawing.
 */
export function syncElementSignatures(
	elements: readonly ExcalidrawElement[],
	target: ElementSignature[],
): void {
	target.length = elements.length;
	for (let i = 0; i < elements.length; i++) {
		const el = elements[i];
		const existing = target[i];
		if (existing) {
			existing.id = el.id;
			existing.version = el.version;
		} else {
			target[i] = { id: el.id, version: el.version };
		}
	}
}

export function areAppStatesEqual(
	a: Partial<AppState>,
	b: Partial<AppState>,
): boolean {
	return (
		(a.viewBackgroundColor ?? "transparent") ===
			(b.viewBackgroundColor ?? "transparent") &&
		a.gridSize === b.gridSize &&
		a.zenModeEnabled === b.zenModeEnabled &&
		a.gridModeEnabled === b.gridModeEnabled &&
		a.viewModeEnabled === b.viewModeEnabled
	);
}

export function getPersistentAppState(
	appState: Partial<AppState>,
): Partial<AppState> {
	if (
		appState === null ||
		Object.prototype.toString.call(appState) !== "[object Object]"
	)
		return {};
	return {
		viewBackgroundColor: appState.viewBackgroundColor ?? "transparent",
		gridSize: appState.gridSize,
		zenModeEnabled: appState.zenModeEnabled,
		gridModeEnabled: appState.gridModeEnabled,
		viewModeEnabled: appState.viewModeEnabled,
	};
}
