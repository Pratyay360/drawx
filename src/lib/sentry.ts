import * as Sentry from "@sentry/react";

const SENTRY_DSN =
  "https://41990cc48e061c70a5a043e635b63eb6@o4510758181208064.ingest.de.sentry.io/4512250072268880";

let initialized = false;

export function initSentry(): void {
  if (initialized) return;
  initialized = true;
  Sentry.init({ dsn: SENTRY_DSN });
  if (import.meta.env.DEV) {
    (globalThis as { Sentry?: typeof Sentry }).Sentry = Sentry;
  }
}

export { Sentry };
