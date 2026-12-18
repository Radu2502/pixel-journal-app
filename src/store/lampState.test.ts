import { describe, expect, it } from 'vitest'
import { LocalLamp } from './lampState'

/**
 * Lampa se ține minte, iar necunoscutul înseamnă aprinsă.
 *
 * Regula pe care o apără testele astea nu e comoditatea, e ecranul negru: dacă
 * memoria minte sau lipsește, răspunsul trebuie să fie „arde". O lampă care nu
 * se aprinde e o carte pe care nu o vede, iar prioritatea 1 spune că
 * deschiderea nu costă nimic.
 */

function slot(initial: Record<string, string> = {}) {
  const held = new Map(Object.entries(initial))
  return {
    getItem: (k: string) => held.get(k) ?? null,
    setItem: (k: string, v: string) => void held.set(k, v),
    removeItem: (k: string) => void held.delete(k),
    clear: () => held.clear(),
    key: () => null,
    length: 0,
    held,
  } as unknown as Storage & { held: Map<string, string> }
}

describe('whether the lamp is burning', () => {
  it('is lit when nothing has been remembered yet', () => {
    expect(new LocalLamp(slot()).read()).toBe(true)
  })

  it('is lit where the browser has no storage at all', () => {
    expect(new LocalLamp(null).read()).toBe(true)
  })

  it('is out once she put it out, and lit once she lit it again', () => {
    const storage = slot()
    const lamp = new LocalLamp(storage)
    lamp.write(false)
    expect(new LocalLamp(storage).read()).toBe(false)
    lamp.write(true)
    expect(new LocalLamp(storage).read()).toBe(true)
  })

  it('is lit when the slot holds something this build did not write', () => {
    expect(new LocalLamp(slot({ 'pixel-journal:lamp': 'ceva' })).read()).toBe(true)
  })

  it('never throws, whatever the storage does', () => {
    const angry = {
      getItem: () => {
        throw new Error('site data off')
      },
      setItem: () => {
        throw new Error('site data off')
      },
    } as unknown as Storage
    const lamp = new LocalLamp(angry)
    expect(lamp.read()).toBe(true)
    expect(() => lamp.write(false)).not.toThrow()
  })
})
