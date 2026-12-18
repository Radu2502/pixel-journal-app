import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { gridToPng, pngToGrid } from './format/png'
import { Logger } from './log/logger'
import { logScreen } from './log/screenSize'
import { logWindowErrors } from './log/windowErrors'
import { IndexedDbFiles } from './store/indexedDbFiles'
import { IndexedDbLogFiles } from './store/indexedDbLogFiles'
import { JournalStore } from './store/journalStore'
import { askForPersistence } from './store/persistence'
import { browserScratch } from './store/scratch'
import { App } from './ui/App'

/**
 * The only place that decides where bytes actually live. Swapping IndexedDbFiles
 * for a filesystem-backed one is the whole of what shipping to Windows changes
 * about this application.
 */

// The log is built first and given to everything else, so that a journal which
// fails to open still says so somewhere. It is never awaited: if the log itself
// cannot be opened, the application does not notice.
const log = new Logger(new IndexedDbLogFiles())
log.start() // clears out everything older than the last seven days
logWindowErrors(log)
log.info('app.started')
// Her screen, measured on her machine rather than estimated from here. The
// minimum the journal refuses to open under is being cut to fit a guess at this
// number until the `.exe` has been opened once.
logScreen(log)

// Asked once at startup, and never waited on. Whether the browser agrees to keep
// her journal has no bearing on whether it opens.
void askForPersistence(
  {
    // Typed as always present and genuinely absent in older browsers, which is
    // why this asks what it is rather than whether it is there.
    storage: typeof navigator.storage?.persist === 'function' ? navigator.storage : null,
    // Chromium decides out of its own heuristics and shows nothing; Firefox
    // raises a permission doorhanger, which is the one thing this application
    // does not do. `userAgentData` exists only in Chromium — a fact about the
    // engine rather than a string that can be made to say anything.
    asksSilently: 'userAgentData' in navigator,
  },
  log,
)

const store = new JournalStore(
  new IndexedDbFiles('pixel-journal', undefined, log),
  { encode: gridToPng, decode: pngToGrid },
  log,
  // The last-resort slot, and the one thing here that is deliberately not
  // IndexedDB: a page being torn down does not wait for an asynchronous write,
  // and localStorage finishes inside the event that noticed the closing.
  browserScratch(),
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} log={log} />
  </StrictMode>,
)
