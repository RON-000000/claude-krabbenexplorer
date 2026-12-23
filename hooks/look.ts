import { BY_EXTENSION, BY_FOLDER, BY_NAME, ICONS } from './icons'

const own = (table: Record<string, string>, key: string) => (Object.hasOwn(table, key) ? table[key] : undefined)

/** The icon for a name: the whole name first, then its longest ending, as VS Code does it. */
export function iconOf(name: string, isDir: boolean, isOpen = false): string {
  const low = name.toLowerCase()
  if (isDir) {
    const icon = own(BY_FOLDER, low) ?? 'folder'
    return isOpen && ICONS[`${icon}-open`] ? `${icon}-open` : icon
  }
  const whole = own(BY_NAME, low)
  if (whole) return whole
  for (let dot = low.indexOf('.'); dot >= 0; dot = low.indexOf('.', dot + 1)) {
    const icon = own(BY_EXTENSION, low.slice(dot + 1))
    if (icon) return icon
  }
  return 'file'
}

export const ROW_H = 22
const STEP = 12
const width = (depth: number) => 6 + depth * STEP + 14 + 20

const iconAt = (icon: string, x: number, y: number, size: number) => {
  const [box, art] = ICONS[icon] ?? ICONS.file ?? ['0 0 16 16', '']
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${box}">${art}</svg>`
}

/** The left of a row: a line for each folder it lies in, the arrow of a folder, and the icon. */
export function rowArt(depth: number, icon: string, arrow: 'open' | 'closed' | 'none', height = ROW_H): { source: string; width: number } {
  const w = width(depth)
  const mid = height / 2
  let out = ''
  for (let i = 0; i < depth; i += 1) out += `<path d="M${13 + i * STEP}.5 0V${height}" stroke="#808080" stroke-opacity=".28"/>`
  const x = 6 + depth * STEP
  if (arrow === 'closed') out += `<path d="M${x + 5} ${mid - 3.5}l3.5 3.5-3.5 3.5" fill="none" stroke="#8b8b8b" stroke-width="1.3"/>`
  if (arrow === 'open') out += `<path d="M${x + 3} ${mid - 1.8}l3.5 3.5 3.5-3.5" fill="none" stroke="#8b8b8b" stroke-width="1.3"/>`
  return { source: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}">${out}${iconAt(icon, x + 14, mid - 8, 16)}</svg>`, width: w }
}

// In the middle between VS Code's light and dark tones, so that they read on both.
export const GIT_INK: Record<string, string> = { M: '#c08a2a', N: '#4f9f5c', D: '#cc5247' }
export const GIT_WORD: Record<string, string> = { M: 'geändert', N: 'neu', D: 'gelöscht' }
export const MARK_INK = { read: '#9a86d6', write: '#d98a3a' } as const
