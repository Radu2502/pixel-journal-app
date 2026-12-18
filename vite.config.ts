import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Where the application answers, and it is one place.
 *
 * The browser scopes IndexedDB to the origin, so the dev server and the built
 * page must share a port or they are two different journals — a week of build
 * step 2 split in half by which command happened to be run that evening.
 *
 * Pinned, and a failure rather than a silent move to the next free port. Moving
 * succeeds, and what it succeeds at is opening an empty journal.
 *
 * `host` because she is not going to run a browser inside a devcontainer.
 *
 * Written once and used twice on purpose; `src/store/oneOrigin.test.ts` fails if
 * the two ever come apart.
 */
const ORIGIN = { host: true, port: 5173, strictPort: true } as const

export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the built page also works when it is loaded from
  // disk inside the desktop wrapper rather than served over http.
  base: './',
  // `npm run dev` — the toolchain, for building it.
  server: ORIGIN,
  // `npm start` — the built page, for using it. This is the one step 2 runs on.
  preview: ORIGIN,
})
