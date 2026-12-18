import type { LogFiles } from './types'

/** LogFiles held in memory: what the tests log to, and nothing else. */
export class MemoryLogFiles implements LogFiles {
  private files = new Map<string, string>()

  async append(file: string, line: string): Promise<void> {
    this.files.set(file, (this.files.get(file) ?? '') + line + '\n')
  }

  async read(file: string): Promise<string | null> {
    return this.files.get(file) ?? null
  }

  async list(): Promise<string[]> {
    return [...this.files.keys()].sort()
  }

  async remove(file: string): Promise<void> {
    this.files.delete(file)
  }
}
