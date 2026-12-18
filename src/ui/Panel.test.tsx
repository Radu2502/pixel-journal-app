import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PALETTE_HEXES } from '../pixel/palette'
import { PARCHMENT, GOLD, WOOD } from './backdropLayout'
import { TOOL_INK, TOOL_RIM } from './toolPalette'
import { PANEL_FILL, Panel } from './Panel'

/**
 * The panel's fill, pinned the way every other provisional value here is, and
 * its edge, which is not provisional any more.
 *
 * Both were written straight into the style object, unnamed and unmarked, which
 * made them the only surface colours in the application that looked decided. The
 * book's placeholder greys carry "PROVISIONAL, and more than that — temporary";
 * these carried nothing, so a reader had no way to tell a colour nobody had
 * chosen from one somebody had.
 *
 * Pinning the fill here is what makes a correction announce itself instead of
 * quietly moving a surface that three panels sit on.
 */
describe('the panel surface, while its fill is still a placeholder', () => {
  it('is the fill currently chosen, and says so out loud when it moves', () => {
    expect(PANEL_FILL).toBe('#c5ad84')
  })

  it('paints itself with it and with nothing typed in by hand', () => {
    render(
      <Panel name="Paleta" anchor="right">
        <p>ceva</p>
      </Panel>,
    )
    const panel = screen.getByRole('group', { name: 'Paleta' })
    expect(panel.style.backgroundColor).toBe(PANEL_FILL)
  })

  it('keeps the fill out of her palette', () => {
    expect({ colour: PANEL_FILL, hers: PALETTE_HEXES.includes(PANEL_FILL) }).toEqual({
      colour: PANEL_FILL,
      hers: false,
    })
  })

  /**
   * What replaced the skipped test that stood here. Its assertion — "no tone of
   * hers" — is itself wrong under decizii 40: the pair is *allowed* to reuse one
   * of her colours, because it never appears alone. `#8d99ae` did not fail for
   * colliding with her palette, it failed for being the only tone, and the panel
   * lost its edge wherever she had drawn in her index 3.
   *
   * So what is guarded is the pair, not the absence of a collision: the edge is
   * the ink, and the rim is against it. Whichever of the two her drawing
   * swallows, the other one is still there.
   */
  it('draws its edge in both tones, so it has one on any drawing of hers', () => {
    render(
      <Panel name="Paleta" anchor="right">
        <p>ceva</p>
      </Panel>,
    )
    const panel = screen.getByRole('group', { name: 'Paleta' })
    expect(panel.style.borderColor).toBe(TOOL_INK)
    expect(panel.style.boxShadow).toContain(TOOL_RIM)
  })

  /**
   * Nor is the fill one of the three surfaces the desk is painted with. It is
   * scaffolding; those three are decided, and step 1 gave a verdict on them.
   */
  it('is none of the three decided surfaces either', () => {
    expect([PARCHMENT, GOLD, WOOD]).not.toContain(PANEL_FILL)
  })
})
