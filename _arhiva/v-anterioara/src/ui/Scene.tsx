import { SCENES, type SceneId } from '../scene/scenes'
import { useStageScale } from './useStageScale'

/**
 * The decorative backdrop layer. Wholly aria-hidden and pointer-transparent —
 * interactive controls live in a separate layer, never inside this one.
 */
export function Scene({ sceneId }: { sceneId: SceneId }) {
  useStageScale()
  return (
    <div className="scene" aria-hidden="true">
      <div
        className="scene__backdrop"
        style={{ backgroundImage: `url(${SCENES[sceneId].url})` }}
      />
    </div>
  )
}
