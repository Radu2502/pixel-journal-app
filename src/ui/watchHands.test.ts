import { describe, expect, it } from 'vitest'
import { HOUR_HAND, MINUTE_HAND, watchHands } from './watchHands'
import anchors from './art/anchors.json'

/**
 * The hands of the pocket watch, as grains from the dial's centre — x to the
 * right, y down, as on the screen. The values are the point: a hand that
 * "looked about right" is how a clock ends up running backwards.
 */
describe('watchHands', () => {
  it('at three o\'clock the minute hand stands up and the hour hand points right', () => {
    const { hour, minute } = watchHands(15, 0)
    expect(minute).toEqual([...Array(MINUTE_HAND)].map((_, i) => ({ x: 0, y: -(i + 1) })))
    expect(hour).toEqual([...Array(HOUR_HAND)].map((_, i) => ({ x: i + 1, y: 0 })))
  })

  it('at half past six both hands hang down, the hour hand halfway on to seven', () => {
    const { hour, minute } = watchHands(6, 30)
    expect(minute).toEqual([...Array(MINUTE_HAND)].map((_, i) => ({ x: 0, y: i + 1 })))
    // 6:30 → 195°: down and a touch left; the third grain leans over.
    // Written out rather than generated: the hour hand at half past six leans a
    // little past six o'clock, and a run of grains is where that shows.
    expect(hour).toEqual([
      { x: 0, y: 1 },
      { x: -1, y: 2 },
      { x: -1, y: 3 },
      { x: -1, y: 4 },
      { x: -1, y: 5 },
      { x: -2, y: 6 },
      { x: -2, y: 7 },
    ])
  })

  it('at a quarter to nine the minute hand points left', () => {
    const { minute } = watchHands(20, 45)
    expect(minute).toEqual([...Array(MINUTE_HAND)].map((_, i) => ({ x: -(i + 1), y: 0 })))
  })

  it('reads twenty-four hours on a twelve-hour dial', () => {
    expect(watchHands(0, 0).hour).toEqual(watchHands(12, 0).hour)
    expect(watchHands(23, 15).hour).toEqual(watchHands(11, 15).hour)
  })
})

/**
 * Acele stau pe cadranul care e desenat, nu pe unul ținut minte.
 *
 * Cadranul a fost 20,5 grăunți cu marcaje la 18, iar acele 11 și 17. E 13 acum,
 * cu marcaje de la 10 — alt desen, altă mărime — și cifrele astea două n-au
 * nimic în ele care să spună asta. Un ac care trece de marginea cadranului nu
 * pică niciun test despre unghiuri: arată ca un ceas stricat, și numai pe ecran.
 *
 * Deci se leagă de desen. Raza cadranului e o ancoră scrisă lângă desen, ca
 * fitilul lămpii și ca gura călimării, și e citită aici.
 */
describe('the hands are the length the drawn dial has room for', () => {
  const dial = anchors.watch.authored.dial.r

  it('reaches the marks with the minute hand, and stops inside the face', () => {
    // The marks stand in the outermost three grains of the face; the minute
    // hand ends just inside them, which is how a watch is read at a glance.
    expect(MINUTE_HAND).toBeLessThan(dial)
    expect(MINUTE_HAND).toBeGreaterThanOrEqual(dial - 3)
  })

  it('stops the hour hand around two thirds of the way out', () => {
    expect(HOUR_HAND).toBeLessThan(MINUTE_HAND)
    expect(HOUR_HAND / dial).toBeGreaterThan(0.45)
    expect(HOUR_HAND / dial).toBeLessThan(0.7)
  })

  /** The tip of the longest hand, at every hour, is on the face. */
  it('keeps every grain of both hands on the face, all round the clock', () => {
    for (let h = 0; h < 12; h++) {
      for (const m of [0, 15, 30, 45]) {
        const { hour, minute } = watchHands(h, m)
        const furthest = Math.max(...[...hour, ...minute].map((g) => Math.hypot(g.x, g.y)))
        expect(furthest).toBeLessThan(dial)
      }
    }
  })
})
