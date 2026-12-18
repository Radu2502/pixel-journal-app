import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const cacheDir = join(homedir(), '.cache', 'ms-playwright')
const ok =
  existsSync(cacheDir) &&
  readdirSync(cacheDir).some((d) => d.startsWith('chromium'))

if (!ok) {
  console.error(
    '\nMEDIU INCOMPLET: Chromium pentru Playwright lipseste.\n' +
      'Ruleaza: npx playwright install chromium\n' +
      'Daca esueaza cu libglib/libnss, vezi postCreateCommand din .devcontainer/devcontainer.json\n'
  )
  process.exit(1)
}
console.log('check-env: OK')
