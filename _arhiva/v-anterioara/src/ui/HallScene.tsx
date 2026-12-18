import { Scene } from './Scene'
import { Anchored } from './Anchored'
import { FlameLayers } from './FlameLayers'
import { ANCHORS } from '../scene/anchors'
import { FLAMES, FLAME_LEGEND } from '../scene/flames'

/**
 * Rendered inside CalendarScreen for the same reason DeskScene sits inside
 * DayScreen: scene ownership follows the screen, so navigation swaps scenes
 * instead of stacking them.
 */
export function HallScene() {
  return (
    <>
      <Scene sceneId="hall" />
      <div className="control-layer" aria-hidden="true">
        <Anchored anchor={ANCHORS.hall.flame}>
          <FlameLayers frames={FLAMES.hall} legend={FLAME_LEGEND} />
        </Anchored>
      </div>
    </>
  )
}
