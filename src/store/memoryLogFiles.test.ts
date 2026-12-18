import { describeLogFiles } from './logFilesContract'
import { MemoryLogFiles } from './memoryLogFiles'

describeLogFiles('MemoryLogFiles', () => new MemoryLogFiles())
