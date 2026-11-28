import * as Sentry from "@sentry/react";
import { defaultOptions } from "tauri-plugin-sentry-api";
import { isTauri } from "../services/tauri.ts";

const SENTRY_DSN =
	"https://41990cc48e061c70a5a043e635b63eb6@o4510758181208064.ingest.de.sentry.io/4512250072268880";

type InitOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

let initialized = false;

/**
 * In the Tauri webview the Rust SDK owns the DSN and sending, so the browser
 * client hands envelopes over IPC instead of posting them itself. The plugin
 * is configured with `JavaScriptOptions::no_injection()`, so this is the only
 * browser client in that webview.
 */
function tauriTransportOptions(): InitOptions {
	const pluginIntegrations = defaultOptions.integrations;
	return {
		...defaultOptions,
		// Composing with the plugin's mapping keeps scopeToRustIntegration and
		// normalizeUrlsIntegration installed; replacing it would drop them.
		integrations: (integrations) => [
			...(typeof pluginIntegrations === "function"
				? pluginIntegrations(integrations)
				: (pluginIntegrations ?? [])),
			Sentry.browserTracingIntegration(),
			Sentry.replayIntegration(),
			Sentry.feedbackIntegration(),
		],
	};
}

export function initSentry(): void {
	if (initialized) return;
	initialized = true;
	Sentry.init({
		...(isTauri()
			? tauriTransportOptions()
			: {
					dsn: SENTRY_DSN,
					integrations: [
						Sentry.browserTracingIntegration(),
						Sentry.replayIntegration(),
						Sentry.feedbackIntegration(),
					],
				}),
		environment: "production",
		tracesSampleRate: 1.0,
		replaysSessionSampleRate: 0.1,
		replaysOnErrorSampleRate: 1.0,
		tracePropagationTargets: [/.*/],
		debug: import.meta.env.DEV,
	});
	Sentry.logger.info("drawx app starting", {
		runtime: isTauri() ? "tauri" : "web",
	});
	Sentry.metrics.count("drawx.app_start", 1);
	if (import.meta.env.DEV) {
		(globalThis as { Sentry?: typeof Sentry }).Sentry = Sentry;
	}
}

export { Sentry };
