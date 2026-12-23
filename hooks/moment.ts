// What time it is for the crew: season, feast, hour and weather, each a tag that characters answer to.
export type Weather = 'sonne' | 'wolken' | 'nebel' | 'regen' | 'schnee' | 'gewitter' | 'wind'
export type Moment = { season: string; feast?: string; hour: string; isWeekend: boolean; isNight: boolean; weather?: Weather }

export const FEASTS: Record<string, string> = {
  neujahr: 'Neujahr', koenige: 'Dreikönigstag', valentin: 'Valentinstag', fasnacht: 'Fasnacht', ostern: 'Ostern', muttertag: 'Muttertag',
  august: '1. August', halloween: 'Halloween', raebe: 'Räbeliechtli', samichlaus: 'Samichlaus', advent: 'Advent', weihnachten: 'Weihnachten', silvester: 'Silvester',
}
export const WEATHERS: Record<Weather, string> = { sonne: 'Sonne', wolken: 'Wolken', nebel: 'Nebel', regen: 'Regen', schnee: 'Schnee', gewitter: 'Gewitter', wind: 'Wind' }
export const SEASONS: Record<string, string> = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' }
export const HOURS: Record<string, string> = { morgen: 'Morgen', tag: 'Tag', mittag: 'Mittag', abend: 'Abend', nacht: 'Nacht' }

const DAY = 86_400_000

/** Easter Sunday as a UTC midnight, by the Gregorian computus. */
export function easter(year: number): number {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114
  return Date.UTC(year, Math.floor(f / 31) - 1, (f % 31) + 1)
}

export function feastOf(year: number, month: number, day: number): string | undefined {
  const md = month * 100 + day
  if (md === 101 || md === 102) return 'neujahr'
  if (md === 106) return 'koenige'
  if (md === 214) return 'valentin'
  const off = Math.round((Date.UTC(year, month - 1, day) - easter(year)) / DAY)
  // Dirty Thursday to the end of the Basel carnival.
  if (off >= -52 && off <= -39) return 'fasnacht'
  if (off >= -3 && off <= 1) return 'ostern'
  if (month === 5 && day >= 8 && day <= 14 && new Date(Date.UTC(year, 4, day)).getUTCDay() === 0) return 'muttertag'
  if (md === 731 || md === 801) return 'august'
  if (md >= 1028 && md <= 1031) return 'halloween'
  if (md >= 1107 && md <= 1114) return 'raebe'
  if (md === 1205 || md === 1206) return 'samichlaus'
  if (md >= 1223 && md <= 1226) return 'weihnachten'
  if (md === 1231) return 'silvester'
  if (month === 12 && day < 23) return 'advent'
  return undefined
}

/** `local` is the epoch shifted by the person's own offset, so UTC getters read local time. */
export function momentOf(local: number, weather?: Weather): Moment {
  const d = new Date(local)
  const month = d.getUTCMonth() + 1
  const h = d.getUTCHours()
  const feast = feastOf(d.getUTCFullYear(), month, d.getUTCDate())
  return {
    season: month < 3 || month === 12 ? 'winter' : month < 6 ? 'fruehling' : month < 9 ? 'sommer' : 'herbst',
    hour: h < 5 || h >= 22 ? 'nacht' : h < 10 ? 'morgen' : h === 12 ? 'mittag' : h < 18 ? 'tag' : 'abend',
    isWeekend: d.getUTCDay() === 0 || d.getUTCDay() === 6,
    isNight: h < 6 || h >= 21,
    ...(feast ? { feast } : {}),
    ...(weather ? { weather } : {}),
  }
}

/** A WMO weather code and the wind in km/h, as Open-Meteo gives them. */
export function weatherOf(code: number, wind: number): Weather {
  if (code >= 95) return 'gewitter'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'schnee'
  if (code >= 51) return 'regen'
  if (code === 45 || code === 48) return 'nebel'
  if (wind >= 40) return 'wind'
  return code <= 1 ? 'sonne' : 'wolken'
}

export function minutesOffset(zone: string): number {
  const m = /^([+-])(\d\d)(\d\d)/.exec(zone.trim())
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0
}
