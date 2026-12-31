# AGENTS.md

Project guidance for AI coding agents.

## Project

Drawx is an offline-first whiteboard and sketching app. It runs as a Tauri v2
desktop app and as a web app. Canvases use Excalidraw. Data is stored locally
in SQLite.

## Stack

- Desktop shell: Tauri v2 (Rust) in `src-tauri/`
- Frontend: React 19, TypeScript, Vite 8, `react-router-dom` in `src/`
- State: Zustand stores in `src/stores/`
- Data: SQLite with `rusqlite` on the Rust side; frontend calls it through
  Tauri commands in `src/services/tauri.ts`
- UI: Astryx design system (`@astryxdesign/*`), Tailwind CSS v4, StyleX
- Monitoring: Sentry (frontend `@sentry/react`, Rust `sentry`)
- Lint and format: Biome

## Layout

- `src/` — frontend code
  - `features/` — dashboard
  - `canvas/` — editor, hooks, canvas state
  - `components/` — shared UI components
  - `services/` — Tauri calls, library storage, database
  - `stores/` — Zustand stores
  - `themes/` — theme definitions
- `src-tauri/src/` — Rust backend (canvas, db, libraries, mcp, config)
- `scripts/` — build helper scripts
- `flatpak/` — Flatpak packaging files

## Commands

Always use `bun`. Do not use npm, pnpm, or yarn.

- Install: `bun install`
- Dev server: `bun run dev`
- Tauri dev: `bun run tauri dev`
- Typecheck: `bun run typecheck`
- Lint: `bun run lint`
- Format: `bun run format`
- Frontend build: `bun run build`
- Tauri release build: `bun run tauri:build`

## Conventions

- Biome format uses tabs and double quotes. Run `bun run format` before you
  commit.
- Import alias: `@/*` maps to `./src/*`. Package imports `#components/*`,
  `#lib/*`, and `#hooks/*` also exist.
- Keep Tauri commands in Rust and call them from `src/services/tauri.ts`.
- Do not add a new library if an existing one does the job.

## Documentation

- Tauri v2: https://v2.tauri.app/llms.txt
- React: https://react.dev/llms.txt
- Vite: https://vite.dev/llms.txt
- Zustand: https://zustand.docs.pmnd.rs/llms.txt
- Sentry: https://sentry.io/llms.txt
- Excalidraw: https://deepwiki.com/excalidraw/excalidraw
- Astryx UI: use the installed CLI, not a web link:
  - `bunx @astryxdesign/cli search "<topic>"`
  - `bunx @astryxdesign/cli component --list`
  - `bunx @astryxdesign/cli component <Name>`
