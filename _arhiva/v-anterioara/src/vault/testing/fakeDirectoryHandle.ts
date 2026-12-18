type Entry = FakeFileHandle | FakeDirectoryHandle

export class FakeWritableStream {
  private chunks: BlobPart[] = []
  constructor(private onClose: (blob: Blob) => void) {}

  async write(data: BlobPart): Promise<void> {
    this.chunks.push(data)
  }

  async close(): Promise<void> {
    this.onClose(new Blob(this.chunks))
  }
}

export class FakeFileHandle {
  readonly kind = 'file' as const
  private content: Blob = new Blob([])

  constructor(public name: string) {}

  async getFile(): Promise<File> {
    return new File([this.content], this.name)
  }

  async createWritable(): Promise<FakeWritableStream> {
    return new FakeWritableStream((blob) => {
      this.content = blob
    })
  }
}

export class FakeDirectoryHandle {
  readonly kind = 'directory' as const
  private children = new Map<string, Entry>()
  private permissionState: 'granted' | 'denied' | 'prompt' = 'granted'

  constructor(public name: string) {}

  async getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FakeDirectoryHandle> {
    const existing = this.children.get(name)
    if (existing) {
      if (existing.kind !== 'directory') throw new Error(`${name} is a file`)
      return existing
    }
    if (!options?.create) throw new DOMException('Not found', 'NotFoundError')
    const dir = new FakeDirectoryHandle(name)
    this.children.set(name, dir)
    return dir
  }

  async getFileHandle(name: string, options?: { create?: boolean }): Promise<FakeFileHandle> {
    const existing = this.children.get(name)
    if (existing) {
      if (existing.kind !== 'file') throw new Error(`${name} is a directory`)
      return existing
    }
    if (!options?.create) throw new DOMException('Not found', 'NotFoundError')
    const file = new FakeFileHandle(name)
    this.children.set(name, file)
    return file
  }

  async removeEntry(name: string): Promise<void> {
    this.children.delete(name)
  }

  async *entries(): AsyncIterableIterator<[string, Entry]> {
    for (const entry of this.children) yield entry
  }

  async queryPermission(): Promise<'granted' | 'denied' | 'prompt'> {
    return this.permissionState
  }

  async requestPermission(): Promise<'granted' | 'denied'> {
    this.permissionState = 'granted'
    return this.permissionState
  }

  setPermissionState(state: 'granted' | 'denied' | 'prompt'): void {
    this.permissionState = state
  }
}

export function createFakeRootHandle(): FakeDirectoryHandle {
  return new FakeDirectoryHandle('root')
}
