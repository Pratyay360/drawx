/**
 * Temporary control for verifying Sentry's error tracking. Throws on click so
 * the error boundary and Sentry transport can be exercised end to end.
 */
export function SentryErrorButton() {
  return (
    // Fixed so it stays clickable over the full-height app shell.
    <div className="fixed right-3 bottom-3 z-50">
      <button
        type="button"
        className="rounded border px-3 py-1.5 text-sm"
        onClick={() => {
          throw new Error("This is your first error!");
        }}
      >
        Break the world
      </button>
    </div>
  );
}
