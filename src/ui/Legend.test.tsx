import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { LEGEND } from './legendContent'
import { Legend } from './Legend'
import { MIN_NIB } from './toolShortcuts'
import { MIN_ZOOM } from './canvasScale'

/**
 * Cartonașul cu comenzi, întors pe tastă — decizia 48.
 *
 * Ea nu e programatoare și nu are unde afla tastele, deci legenda trebuie să
 * existe; dar o legendă care nu se închide niciodată e o bară de stare, citită
 * o dată și filtrată de a doua zi. Se deschide cu `L`, se închide cu `L` sau cu
 * `Esc`, iar sub carte nu rămâne nimic.
 *
 * Rândurile se adună din modulele care dețin tastele. O legendă tastată de mână
 * rămâne în urmă la primul ciclu care adaugă o tastă, și atunci minte pe ecran.
 */

function show(props: Partial<Parameters<typeof Legend>[0]> = {}) {
  return render(
    <Legend
      tool="pencil"
      nib={MIN_NIB}
      zoom={MIN_ZOOM}
      measuring={false}
      colourHex="#ff6b6b"
      canUndo={false}
      canRedo={false}
      {...props}
    />,
  )
}

describe('the legend card', () => {
  it('writes every key the modules answer to, with nothing left out', () => {
    const { container } = show()
    const written = container.textContent ?? ''
    const missing = LEGEND.flatMap((section) => section.entries.map((entry) => entry.keys)).filter(
      (keys) => !written.includes(keys),
    )
    expect(missing).toEqual([])
  })

  it('has nothing to press on it, because there is nothing to press anywhere', () => {
    const { container } = show()
    expect(container.querySelectorAll('button')).toHaveLength(0)
  })

  it('says what each key does, in her language', () => {
    show()
    const card = screen.getByRole('group', { name: 'Comenzi' })
    expect(within(card).getByText('Anulează ultima mișcare')).toBeInTheDocument()
    expect(within(card).getByText('Selecție — trage un dreptunghi')).toBeInTheDocument()
    expect(within(card).getByText('Agenda — răsfoiește lunile')).toBeInTheDocument()
    expect(within(card).getByText('Șterge tot desenul — întreabă întâi')).toBeInTheDocument()
  })

  it('dims what cannot be done yet, rather than hiding it', () => {
    const { container } = show({ canUndo: false, canRedo: true })
    expect(container.querySelector('[data-testid="legenda-Anulează"]')).toHaveAttribute('data-can', 'false')
    expect(container.querySelector('[data-testid="legenda-Refă"]')).toHaveAttribute('data-can', 'true')
  })

  it('marks which tool is hers right now, and only that one', () => {
    const { container } = show({ tool: 'bucket' })
    const active = [...container.querySelectorAll('[data-active="true"]')].map((n) => n.getAttribute('data-testid'))
    expect(active).toEqual(['legenda-Găleată'])
  })

  /**
   * Ce plătește decizia 48: bara scoasă era singurul loc unde stăteau grosimea
   * și mărirea. Stau pe rândurile lor de aici, deci se văd când o deschide.
   */
  it('carries the values the rail used to show, on the rows of the keys that change them', () => {
    show({ nib: 4, zoom: 3, measuring: true })
    expect(screen.getByLabelText('Grosime curentă')).toHaveTextContent('4')
    expect(screen.getByLabelText('Mărire curentă')).toHaveTextContent('3×')
    expect(screen.getByLabelText('Culoarea cu care desenezi')).toHaveStyle({ backgroundColor: '#ff6b6b' })
    expect(screen.getByText('pornite')).toBeInTheDocument()
  })
})
