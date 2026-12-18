import { Panel } from './Panel'
import { LEGEND } from './legendContent'
import { TOOL_INK } from './toolPalette'
import type { Tool } from './PixelCanvas'

/**
 * Every key the day screen answers to, on a card she opens with one of them.
 *
 * Decision 33: the application is a gift for someone who does not know the keys
 * and has nowhere to find them out. She is not a programmer who presses `?` out
 * of reflex — so "minimalist" is not allowed to mean "hidden", and a screen she
 * cannot learn from is worse than a crowded one.
 *
 * It lies on the WRITING leaf, not the drawing one — 6 September. A legend she
 * opens to look up how to draw, drawn on top of the drawing, is the one place
 * it must not be.
 *
 * Decision 48 put it back on a key after decision 45 had nailed it under the
 * book. What stood there was not a legend but a status bar: read once, filtered
 * out by the second day, and permanently in the way of the one object that is
 * supposed to be alone on the desk. It opens, is used, and closes — the same
 * shape as the mixer and the palette, for the same reason.
 *
 * IT CARRIES THE VALUES THE RAIL USED TO SHOW. The rail left at decision 45 and
 * took the only place the nib width and the magnification appeared; they live
 * on their own rows here, which is the cost 48 names and accepts.
 *
 * The only thing here that knows what a legend looks like. What it says comes
 * from `legendContent.ts`, which collects it from the modules that own the keys, so
 * this whole component can be redrawn at the art step without one of them being
 * opened.
 */

type Props = {
  /** Undefined on the month, where no tool is in her hand and no row is marked. */
  tool?: Tool
  nib: number
  zoom: number
  measuring: boolean
  colourHex: string
  canUndo: boolean
  canRedo: boolean
  /** Whether the lamp is burning: the row says which, since the key does both. */
  lit?: boolean
}

export function Legend({ tool, nib, zoom, measuring, colourHex, canUndo, canRedo, lit = true }: Props) {
  return (
    <Panel name="Comenzi" anchor="left">
      {/*
        ONE COLUMN, AND ON THE LEAF THAT IS NOT THE CANVAS. It was two columns
        over the drawing, and all three of its faults came from that one place:
        the second column ran past the leaf's edge and `overflow: hidden` took
        the ends off its sentences — "Anulează ultima mișcar", "Flacăra — stinge
        sau aprinde la", "Închide ce ai deschis; din pagin" — and what did fit
        covered the whole of the page she draws on.

        A leaf is 140 grains wide and 190 tall, so the room is in the height and
        never was in the width. One column uses it: nothing is cut, nothing
        scrolls, and no section has to be split by hand and read as two lists.
        The screens hand it to the writing leaf, so the canvas stays visible
        while she is reading the keys for it.
      */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {LEGEND.map((section) => (
          <div key={section.title}>
            <h2 style={{ margin: '0 0 2px', fontSize: 12, opacity: 0.75, fontWeight: 600 }}>{section.title}</h2>
            <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1px 10px', fontSize: 13 }}>
              {section.entries.map((entry) => {
                // Whether the command can be used at all right now. Dimmed
                // rather than hidden: a row that disappears when it is not
                // available teaches nothing about when it would be.
                const can =
                  entry.shows === 'undo' ? canUndo : entry.shows === 'redo' ? canRedo : undefined
                return (
                  <div
                    key={`${entry.keys} ${entry.does}`}
                    data-testid={`legenda-${entry.short ?? entry.does}`}
                    data-active={entry.tool && entry.tool === tool ? 'true' : undefined}
                    data-can={can === undefined ? undefined : String(can)}
                    style={{ display: 'contents', opacity: can === false ? 0.45 : undefined }}
                  >
                    <dt style={{ fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{entry.keys}</dt>
                    <dd style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                      {/*
                        `entry.tool &&` is the same guard `data-active` above
                        already carries, and the reason is the calendar: there
                        no tool is in her hand, so `tool` is undefined — and
                        every row that names no tool matched it and came out
                        bold. Bold has one meaning here, "this is the one you
                        are holding", and on the month nothing is.
                      */}
                      <span style={{ fontWeight: entry.tool && entry.tool === tool ? 700 : undefined }}>{entry.does}</span>
                      {/*
                        What the key is currently set to. Only where there is
                        a value to state: a legend that answered every row
                        with a number would be a table of settings, which is
                        the thing decizii 48 took off the screen.
                      */}
                      {entry.shows === 'nib' && (
                        <span aria-label="Grosime curentă" style={{ fontVariantNumeric: 'tabular-nums', opacity: 0.75 }}>
                          {nib}
                        </span>
                      )}
                      {entry.shows === 'zoom' && (
                        <span aria-label="Mărire curentă" style={{ fontVariantNumeric: 'tabular-nums', opacity: 0.75 }}>
                          {zoom}×
                        </span>
                      )}
                      {entry.shows === 'measuring' && (
                        <span style={{ opacity: 0.75 }}>{measuring ? 'pornite' : 'oprite'}</span>
                      )}
                      {entry.shows === 'lamp' && <span style={{ opacity: 0.75 }}>{lit ? 'aprinsă' : 'stinsă'}</span>}
                      {entry.shows === 'colour' && (
                        <span
                          role="img"
                          aria-label="Culoarea cu care desenezi"
                          style={{
                            width: 12,
                            height: 12,
                            flexShrink: 0,
                            backgroundColor: colourHex,
                            // Both tones, because this square is painted in
                            // whatever she is drawing with and has to hold
                            // against any of them.
                            boxShadow: `0 0 0 1px ${TOOL_INK}`,
                          }}
                        />
                      )}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </div>
        ))}
      </div>
    </Panel>
  )
}
