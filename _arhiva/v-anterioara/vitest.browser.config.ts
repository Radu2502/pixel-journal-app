import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.browser.test.ts'],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      // A supported viewport. The default headless window is narrower than the
      // card itself, which puts every viewport-dependent rule — the calendar's
      // sub-647px fallback especially — permanently in its degraded branch.
      // MIN_VIEWPORT is 864x540; this sits comfortably above it.
      instances: [{ browser: 'chromium', viewport: { width: 1280, height: 800 } }],
    },
  },
})
