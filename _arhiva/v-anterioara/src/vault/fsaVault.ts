import type { ISODate } from '../calendar/calendar'
import { monthOf } from '../calendar/calendar'
import { PixelGrid } from '../pixel/pixelGrid'
import { serializeEntry, parseEntry } from '../format/entry'
import { gridToPng, pngToGrid } from '../format/png'
import type { Vault, DayEntry, StoredDay, DayMarker } from './types'

async function fileExists(dir: FileSystemDirectoryHandle, name: string): Promise<boolean> {
  try {
    await dir.getFileHandle(name)
    return true
  } catch {
    return false
  }
}

export class FsaVault implements Vault {
  constructor(private root: FileSystemDirectoryHandle) {}

  private async monthDirReadOnly(year: number, month: number): Promise<FileSystemDirectoryHandle | null> {
    try {
      const journal = await this.root.getDirectoryHandle('journal')
      const yearDir = await journal.getDirectoryHandle(String(year))
      return await yearDir.getDirectoryHandle(String(month).padStart(2, '0'))
    } catch {
      return null
    }
  }

  private async monthDirForWrite(year: number, month: number): Promise<FileSystemDirectoryHandle> {
    const journal = await this.root.getDirectoryHandle('journal', { create: true })
    const yearDir = await journal.getDirectoryHandle(String(year), { create: true })
    return yearDir.getDirectoryHandle(String(month).padStart(2, '0'), { create: true })
  }

  async readDay(date: ISODate): Promise<StoredDay | null> {
    const { year, month } = monthOf(date)
    const dir = await this.monthDirReadOnly(year, month)
    if (!dir || !(await fileExists(dir, `${date}.md`))) return null

    const mdHandle = await dir.getFileHandle(`${date}.md`)
    const raw = await (await mdHandle.getFile()).text()
    const parsed = parseEntry(raw)

    let grid = new PixelGrid()
    let gridIntact = true
    if (await fileExists(dir, `${date}.png`)) {
      try {
        const pngHandle = await dir.getFileHandle(`${date}.png`)
        grid = await pngToGrid(await pngHandle.getFile())
      } catch {
        grid = new PixelGrid()
        gridIntact = false
      }
    }

    return {
      date,
      text: parsed.text,
      mood: parsed.mood,
      grid,
      textIntact: parsed.intact,
      gridIntact,
    }
  }

  async writeDay(entry: DayEntry): Promise<void> {
    const { year, month } = monthOf(entry.date)
    const isEmpty = entry.text === '' && entry.mood === null && entry.grid.isBlank()

    const existingDir = await this.monthDirReadOnly(year, month)
    const mdExisted = existingDir ? await fileExists(existingDir, `${entry.date}.md`) : false
    if (isEmpty && !mdExisted) return

    const dir = await this.monthDirForWrite(year, month)

    const mdHandle = await dir.getFileHandle(`${entry.date}.md`, { create: true })
    const mdWritable = await mdHandle.createWritable()
    await mdWritable.write(serializeEntry({ date: entry.date, mood: entry.mood, text: entry.text }))
    await mdWritable.close()

    const pngExisted = existingDir ? await fileExists(existingDir, `${entry.date}.png`) : false
    if (pngExisted || !entry.grid.isBlank()) {
      const pngHandle = await dir.getFileHandle(`${entry.date}.png`, { create: true })
      const pngWritable = await pngHandle.createWritable()
      await pngWritable.write(await gridToPng(entry.grid))
      await pngWritable.close()
    }
  }

  async listMonth(year: number, month: number): Promise<DayMarker[]> {
    const dir = await this.monthDirReadOnly(year, month)
    if (!dir) return []
    const markers: DayMarker[] = []
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind !== 'file' || !name.endsWith('.md')) continue
      const date = name.slice(0, -3)
      const raw = await (await (handle as FileSystemFileHandle).getFile()).text()
      const parsed = parseEntry(raw)
      markers.push({ date, mood: parsed.intact ? parsed.mood : null })
    }
    return markers
  }

  async deleteDay(date: ISODate): Promise<void> {
    const { year, month } = monthOf(date)
    const dir = await this.monthDirReadOnly(year, month)
    if (!dir) return
    await dir.removeEntry(`${date}.md`).catch(() => {})
    await dir.removeEntry(`${date}.png`).catch(() => {})
  }
}
