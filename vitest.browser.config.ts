import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'

/**
 * The small part of the suite that needs a real browser: anything touching a
 * <canvas>, which happy-dom does not implement. Everything else runs in Node,
 * in well under a second, and should stay there.
 */
export default defineConfig({
  plugins: [react()],
  // Without this the test files and the components under test can each end up
  // holding a separately pre-bundled copy of React, and every hook throws. It
  // showed up as a whole suite failing on a cold run and passing on the next.
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    include: ['src/**/*.browser.test.{ts,tsx}'],
    // Matches the Node config, and is what registers Testing Library's cleanup
    // between tests. Without it rendered trees pile up and queries start finding
    // several of everything.
    globals: true,
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      /**
       * A window the journal actually opens in. 1280x800 is under `MIN_WINDOW`,
       * so every test that renders `App` would land on the "widen the window"
       * screen instead of on the page it means to test. Tests that want a
       * narrow window size a container themselves rather than shrinking this.
       */
      instances: [{ browser: 'chromium', viewport: { width: 1920, height: 1080 } }],
    },
  },
})
