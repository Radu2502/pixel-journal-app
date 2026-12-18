import { describeShapeFiles } from './shapeFilesContract'
import { MemoryShapes } from './memoryShapes'

describeShapeFiles('MemoryShapes', () => new MemoryShapes())
