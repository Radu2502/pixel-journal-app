import type { KeyHelp, Shows } from './keyLabel'
import { HELP as TOOLS } from './toolShortcuts'
import { HELP as DRAWING } from './drawingShortcuts'
import { HELP as CLIPBOARD } from './clipboardShortcuts'
import { HELP as FLOATING } from './shapeShortcuts'
import { HELP as PANELS } from './panelShortcuts'

/**
 * Every key the day screen answers to, collected from the modules that own them.
 *
 * Generated and not written out, and that is the whole point of the file. A
 * legend typed by hand falls behind the code at the first cycle that adds a key,
 * and then it lies on screen — in the hands of someone who cannot check it
 * against anything, which is the one reader who has no defence against a lie.
 * The principle is the one in `format-dezvoltare.md`: the only documentation
 * that has stayed true on this project is documentation a suite executes.
 *
 * A test enumerates every key each module answers to and fails if the label it
 * produces is not on this list. Add a key to a module, and either it appears
 * here on its own or the suite says so.
 *
 * Data, never markup. The module that owns a key owns the sentence beside it;
 * the component that draws the legend is the only thing that knows what a
 * legend looks like, so the whole of it can be redrawn at the art step without
 * one of these modules being opened.
 */
export type LegendSection = { title: string; entries: readonly KeyHelp[] }

export const LEGEND: readonly LegendSection[] = [
  { title: 'Unelte', entries: TOOLS },
  { title: 'Desen', entries: DRAWING },
  { title: 'Copiere', entries: CLIPBOARD },
  { title: 'Ce plutește', entries: FLOATING },
  { title: 'Panouri', entries: PANELS },
]

/**
 * One cell of the permanent strip: a command, its keys, and what it shows.
 *
 * Rows are the entries of `LEGEND` grouped by their short name, in order, with
 * the keys joined. That is what turns `[` and `]` into one cell called Grosime
 * and the four arrows into one called Mută — without anyone writing the strip
 * out by hand, which is the failure this whole file exists to prevent.
 */
export type LegendRow = {
  name: string
  keys: string
  does: string
  tool?: string
  shows?: Shows
}

function condense(entries: readonly KeyHelp[]): LegendRow[] {
  const rows: LegendRow[] = []
  for (const entry of entries) {
    const name = entry.short ?? entry.does
    const last = rows[rows.length - 1]
    if (last && last.name === name) {
      last.keys += ` · ${entry.keys}`
      continue
    }
    rows.push({ name, keys: entry.keys, does: entry.does, tool: entry.tool, shows: entry.shows })
  }
  return rows
}

export const LEGEND_ROWS: readonly LegendRow[] = LEGEND.flatMap((section) => condense(section.entries))
