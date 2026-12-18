import { describeDayFiles } from './dayFilesContract'
import { MemoryFiles } from './memoryFiles'

describeDayFiles('MemoryFiles', () => new MemoryFiles())
