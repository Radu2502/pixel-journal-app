import { Scene } from './Scene'
import { Anchored } from './Anchored'
import { FlameLayers } from './FlameLayers'
import { ANCHORS } from '../scene/anchors'
import { FLAMES, FLAME_LEGEND } from '../scene/flames'

/**
 * Rendered inside DayScreen and never hoisted into App, so it unmounts with its
 * screen and two scenes can never animate at once.
 */
export function DeskScene() {
  return (
    <>
      <Scene sceneId="desk" />
      <div className="control-layer" aria-hidden="true">
        <Anchored anchor={ANCHORS.desk.flame}>
          <FlameLayers frames={FLAMES.desk} legend={FLAME_LEGEND} />
        </Anchored>
      </div>
    </>
  )
}
