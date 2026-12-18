import hallUrl from './art/great-hall.png'
import deskUrl from './art/writing-desk.png'

export type SceneId = 'hall' | 'desk'

/**
 * Art is imported rather than referenced from `public/`, so Vite content-hashes
 * and bundles it. Nothing is fetched at runtime — the app is offline-first.
 */
export const SCENES: Record<SceneId, { url: string; file: string }> = {
  hall: { url: hallUrl, file: 'great-hall.png' },
  desk: { url: deskUrl, file: 'writing-desk.png' },
}
