import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    globals: true,
    environment: 'happy-dom',
    /**
     * A window the journal actually opens in.
     *
     * happy-dom defaults to 1024x768, which is under `MIN_WINDOW` — so every
     * test that renders `App` would land on the "widen the window" screen and
     * assert against a book that is deliberately not there. The default is a
     * fixture like any other, and leaving it at a size the application refuses
     * to open in makes sixteen tests about the wrong screen.
     */
    environmentOptions: { happyDOM: { width: 1920, height: 1080 } },
    setupFiles: ['./vitest.setup.ts'],
    /**
     * Browser-mode files have their own config and their own runner; collecting
     * them here fails on the first canvas call.
     *
     * Every pattern below is anchored with a leading double-star segment rather
     * than to the project root, and that is not tidiness. Anchored to the root
     * they only match at the top level, so a nested copy of the repository is
     * invisible to all of them — and one appears the moment a tool opens a git
     * worktree inside the project. Measured on 23 August: a parked worktree
     * carried 128 test files and a `node_modules` of its own, so the suite
     * collected that copy's browser tests, ran them in Node where there is no
     * IndexedDB, and every one of them sat out a 5000ms timeout. `npm test`
     * stopped terminating at all.
     *
     * Anchoring alone stops the hang and is not enough. With only the patterns
     * above, that copy's *Node* tests still run: the suite went from 65 files
     * to 129 and quietly tested a stale checkout alongside this one, which is
     * the same wrong answer as the hang, just delivered in green. A worktree
     * is never project source, so it is excluded outright.
     */
    exclude: [
      '**/worktrees/**',
      '**/node_modules/**',
      '**/dist/**',
      '**/_arhiva/**',
      '**/*.browser.test.{ts,tsx}',
    ],
  },
})
