import type { FaceId, HatId, SkyId, ToneId } from './figure'
import { TONES } from './figure'
import type { Moment } from './moment'

export type Character = { id: string; name: string; trait: string; when: string; hat: HatId; face: FaceId; says: string; done: string }
const c = (when: string, name: string, trait: string, hat: HatId, face: FaceId, says: string, done: string): Character =>
  ({ id: name.toLowerCase(), name, trait, when, hat, face, says, done })

export const CHARACTERS: Character[] = [
  // Always around
  c('immer', 'Schrübli', 'die Tüftlerin', 'helm', 'keins', 'Das kriege ich auseinander.', 'Sitzt, wackelt, hat Luft.'),
  c('immer', 'Sherlock', 'der Detektiv', 'detektiv', 'schnauz', 'Hier stimmt etwas nicht …', 'Der Fall ist gelöst.'),
  c('immer', 'Prof. Zange', 'die Gelehrte', 'doktor', 'brille', 'Streng genommen …', 'Womit bewiesen wäre.'),
  c('immer', 'Käpt’n Kneif', 'der Pirat', 'pirat', 'augenklappe', 'Alle Mann an Deck!', 'Schatz geborgen!'),
  c('immer', 'Abra', 'die Zauberin', 'zauberer', 'keins', 'Simsala …', '… bim!'),
  c('immer', 'Röbi', 'der Gemütliche', 'cowboy', 'keins', 'Immer mit der Ruhe.', 'Siehst du, geht doch.'),
  c('immer', 'Pixeline', 'die Künstlerin', 'beret', 'wangen', 'Da fehlt noch ein Pixel.', 'Voilà, ein Meisterwerk.'),
  c('immer', 'Beat', 'der DJ', 'kopfhoerer', 'keins', 'Im Takt bleiben.', 'Und Schluss-Akkord!'),
  c('immer', 'Graf Klack', 'der Feine', 'zylinder', 'fliege', 'Ich darf doch bitten.', 'Es war mir ein Vergnügen.'),
  c('immer', 'Wirbel', 'die Hibbelige', 'propeller', 'keins', 'Los los los!', 'Schon fertig, was jetzt?'),
  c('immer', 'Bernadette', 'die Köchin', 'koch', 'wangen', 'Eine Prise davon …', 'Es ist angerichtet.'),
  c('immer', 'Florian', 'der Retter', 'feuerwehr', 'schnauz', 'Wo brennt’s?', 'Brand gelöscht.'),
  c('immer', 'Majestät', 'die Chefin', 'krone', 'keins', 'Wir überlegen.', 'Wir sind zufrieden.'),
  c('immer', 'Engeli', 'der Optimist', 'schein', 'wangen', 'Das kommt gut!', 'Hab ich’s nicht gesagt?'),
  c('immer', 'Labine', 'die Testerin', 'sterne', 'brille', 'Was passiert, wenn ich hier …', 'Experiment gelungen.'),
  c('immer', 'Kompass', 'der Pfadfinder', 'strohhut', 'schal', 'Ich kenne eine Abkürzung.', 'Ziel gefunden.'),
  // Seasons
  c('winter', 'Flocke', 'die Frostige', 'pudelmuetze', 'schal', 'Brr, kalter Cache.', 'Eiskalt erledigt.'),
  c('winter', 'Pistenbully', 'der Skifahrer', 'ski', 'sonnenbrille', 'Schuss!', 'Einkehrschwung verdient.'),
  c('fruehling', 'Knospe', 'die Aufgeweckte', 'blumen', 'wangen', 'Es spriesst schon.', 'Erblüht!'),
  c('fruehling', 'Summ', 'die Fleissige', 'sterne', 'keins', 'Von Blüte zu Blüte.', 'Honig im Topf.'),
  c('sommer', 'Badi', 'der Entspannte', 'strohhut', 'sonnenbrille', 'Fünf Minuten Schatten.', 'Ab ins Wasser!'),
  c('sommer', 'Glace', 'die Coole', 'propeller', 'sonnenbrille', 'Nicht schmelzen.', 'Cool geblieben.'),
  c('herbst', 'Laub', 'der Nachdenkliche', 'blatt', 'schal', 'Alles hat seine Zeit.', 'Zusammengerecht.'),
  c('herbst', 'Marroni', 'die Warme', 'beret', 'schal', 'Heissi Marroni!', 'Frisch vom Feuer.'),
  // Weather
  c('regen', 'Tropf', 'der Unerschütterliche', 'suedwester', 'keins', 'Nur ein bisschen Wasser.', 'Im Trockenen.'),
  c('regen', 'Pfütze', 'die Verspielte', 'schirm', 'wangen', 'Platsch!', 'Durch den Regen durch.'),
  c('schnee', 'Schneeball', 'der Freche', 'pudelmuetze', 'rotnase', 'Achtung, Kopf weg!', 'Volltreffer.'),
  c('sonne', 'Sunny', 'die Strahlende', 'strohhut', 'sonnenbrille', 'Was für ein Tag.', 'Glänzend.'),
  c('gewitter', 'Blitz', 'der Geladene', 'helm', 'sonnenbrille', 'Es knistert.', 'Eingeschlagen!'),
  c('nebel', 'Schleier', 'die Rätselhafte', 'detektiv', 'schal', 'Ich sehe fast nichts.', 'Durchblick.'),
  c('wind', 'Böe', 'die Stürmische', 'blatt', 'schal', 'Festhalten!', 'Durchgepustet.'),
  c('wolken', 'Wattebausch', 'der Träumer', 'schein', 'keins', 'Die da sieht aus wie ein Bug.', 'Zurück auf dem Boden.'),
  // Hours
  c('morgen', 'Espresso', 'die Frühaufsteherin', 'koch', 'brille', 'Erst Kaffee, dann Code.', 'Und es ist noch früh.'),
  c('mittag', 'Zmittag', 'der Hungrige', 'koch', 'schnauz', 'Riecht es hier nach Rösti?', 'Mahlzeit!'),
  c('abend', 'Fyrabig', 'der Gelassene', 'beret', 'fliege', 'Das noch, dann Schluss.', 'Feierabend.'),
  c('nacht', 'Nachteule', 'die Schlaflose', 'schlafmuetze', 'brille', 'Psst, alle schlafen.', 'Jetzt aber ins Bett.'),
  c('nacht', 'Schnarch', 'der Müde', 'schlafmuetze', 'keins', 'Nur kurz die Augen zu …', 'Geschafft. Gähn.'),
  c('wochenende', 'Sofi', 'die Faule', 'party', 'sonnenbrille', 'Am Wochenende?!', 'So, Beine hoch.'),
  // Feasts
  c('neujahr', 'Prosit', 'die Vorsatzvolle', 'party', 'fliege', 'Dieses Jahr wird alles getestet.', 'Vorsatz eins: erledigt.'),
  c('neujahr', 'Kater', 'der Verkaterte', 'party', 'sonnenbrille', 'Bitte leise tippen.', 'Uff.'),
  c('koenige', 'Balthasar', 'der König', 'krone', 'bart', 'Ich folge dem Stern.', 'Königli gefunden!'),
  c('koenige', 'Kaspar', 'der Weise', 'krone', 'schal', 'Weihrauch dabei?', 'Übergeben.'),
  c('valentin', 'Amor', 'der Verliebte', 'herz', 'wangen', 'Ein Herz für Tests.', 'Volltreffer ins Herz.'),
  c('valentin', 'Rösli', 'die Romantische', 'blumen', 'wangen', 'Er liebt mich, er kompiliert …', 'Er kompiliert!'),
  c('fasnacht', 'Waggis', 'der Schalk', 'clown', 'rotnase', 'Räppli für alle!', 'Uuh!'),
  c('fasnacht', 'Guggä', 'die Laute', 'party', 'rotnase', 'Tätärä!', 'Zugabe!'),
  c('ostern', 'Löffel', 'der Osterhase', 'hase', 'wangen', 'Wo hab ich das Ei versteckt?', 'Ei gefunden.'),
  c('ostern', 'Tütschi', 'das Küken', 'ei', 'keins', 'Piep?', 'Geschlüpft!'),
  c('muttertag', 'Mami', 'die Fürsorgliche', 'blumen', 'wangen', 'Hast du schon gegessen?', 'Ich bin stolz auf dich.'),
  c('august', 'Helvetia', 'die Festliche', 'schweizer', 'wangen', 'Trittst im Morgenrot …', 'Höhenfeuer brennt!'),
  c('august', 'Tell', 'der Treffsichere', 'schweizer', 'bart', 'Durch diese hohle Gasse.', 'Apfel getroffen.'),
  c('halloween', 'Kürbine', 'die Leuchtende', 'kuerbis', 'keins', 'Süsses oder Bugs?', 'Buh! Erledigt.'),
  c('halloween', 'Hexli', 'die Hexe', 'hexe', 'keins', 'Krötenbein und Semikolon …', 'Verhext gut.'),
  c('raebe', 'Räbe', 'das Lichtli', 'raebe', 'wangen', 'Ich geh mit meiner Laterne.', 'Es leuchtet.'),
  c('samichlaus', 'Chlaus', 'der Samichlaus', 'samichlaus', 'bart', 'Warst du auch brav?', 'Nüssli für alle.'),
  c('samichlaus', 'Schmutzli', 'der Strenge', 'hexe', 'bart', 'Ich habe ein Buch über dich.', 'Diesmal ohne Rute.'),
  c('advent', 'Guetzli', 'die Bäckerin', 'koch', 'wangen', 'Mailänderli oder Brunsli?', 'Frisch aus dem Ofen.'),
  c('advent', 'Zimtstern', 'die Vorfreudige', 'sterne', 'schal', 'Noch ein Türchen.', 'Türchen auf!'),
  c('weihnachten', 'Santa', 'der Schenkende', 'samichlaus', 'bart', 'Ho, ho, … hoppla.', 'Frohe Weihnachten!'),
  c('weihnachten', 'Rudolf', 'das Rentier', 'geweih', 'rotnase', 'Ich leuchte voraus.', 'Punktgenau gelandet.'),
  c('weihnachten', 'Wichtel', 'der Helfer', 'elf', 'wangen', 'Schnell noch einpacken.', 'Schleifchen drum.'),
  c('silvester', 'Rakete', 'die Funkelnde', 'party', 'sonnenbrille', 'Zehn, neun, acht …', 'Prosit!'),
]

export const DEFAULT_CHARACTER = CHARACTERS[0] as Character

/** A steady number from 0 to 1 for a word. */
export function chance(word: string): number {
  let h = 2166136261
  for (let i = 0; i < word.length; i += 1) h = Math.imul(h ^ word.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const pick = <T>(list: readonly T[], word: string): T => list[Math.floor(chance(word) * list.length)] as T

// Whose trade a task is. The first line that fits counts, so the special ones come before the general.
const TRADES: [RegExp, string[]][] = [
  [/\b(bug|fix|fehler|crash|debug|repar|kaputt|broken|hotfix)/i, ['florian', 'schrübli']],
  [/(secur|sicherheit|secret|auth\b|passwort|password|schlüssel)/i, ['florian', 'labine']],
  [/\b(test|prüf|pruef|check|verif|lint|review|kontroll|qa\b)/i, ['labine', 'prof. zange', 'majestät']],
  [/\b(deploy|release|publish|veröffentlich|push|merge|commit|repo)/i, ['käpt’n kneif', 'kompass']],
  [/\b(design|css|layout|style|farb|bild|icon|zeichn|grafik|mockup|ui\b|galerie)/i, ['pixeline', 'graf klack']],
  [/\b(plan|architek|koordin|strateg|konzept|entscheid)/i, ['majestät', 'graf klack']],
  [/\b(such|find|search|explor|recherch|research|lies|lese|read|analys|audit|investigat|untersuch)/i, ['sherlock', 'kompass', 'prof. zange']],
  [/\b(readme|doku|docs?\b|text|schreib|write|übersetz|translat|artikel)/i, ['prof. zange', 'pixeline']],
  [/\b(daten|data|sql|csv|migrat|tabelle|statist)/i, ['labine', 'prof. zange']],
  [/\b(musik|audio|sound|ton\b|video)/i, ['beat']],
  [/\b(schnell|speed|perf|optimi|tempo)/i, ['wirbel', 'abra']],
  [/\b(bau|build|implement|refactor|umbau|erstell|create|add\b|code|install|einricht|setup)/i, ['schrübli', 'abra', 'bernadette']],
]
export const tradeOf = (task: string): string[] => TRADES.find(([rule]) => rule.test(task))?.[1] ?? []

/** How much each tag counts now: a feast most, the everyday crew always a little. */
export function weightsOf(m: Moment): [string, number][] {
  const w: [string, number][] = [['immer', 3], [m.season, 2]]
  if (m.feast) w.push([m.feast, 6])
  if (m.weather) w.push([m.weather, m.weather === 'wolken' ? 1 : 3])
  if (m.hour !== 'tag') w.push([m.hour, m.hour === 'nacht' ? 3 : 2])
  if (m.isWeekend) w.push(['wochenende', 1])
  return w
}

/** The character for an agent, one nobody on show already is while there are any. */
export function castFor(id: string, m: Moment, taken: ReadonlySet<string>, task = ''): Character {
  // Dressed for the task three times in four; the rest of the time the day has its say.
  const fits = CHARACTERS.filter(x => tradeOf(task).includes(x.id) && !taken.has(x.id))
  if (fits.length && chance(id + 'trade') < 0.75) return pick(fits, id + 'who')
  const groups = weightsOf(m).map(([tag, weight]) => [CHARACTERS.filter(x => x.when === tag && !taken.has(x.id)), weight] as const).filter(([list]) => list.length)
  let at = chance(id + 'tag') * groups.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [list, weight] of groups) {
    at -= weight
    if (at < 0) return pick(list, id + 'who')
  }
  return DEFAULT_CHARACTER
}

export function toneFor(id: string, taken: ReadonlySet<string>): ToneId {
  const all = Object.keys(TONES) as ToneId[]
  const free = all.filter(t => !taken.has(t))
  return pick(free.length ? free : all, id + 'tone')
}

export function skyFor(m: Moment): SkyId {
  if (m.feast === 'silvester' || m.feast === 'august' || (m.feast === 'neujahr' && m.isNight)) return 'feuerwerk'
  switch (m.weather) {
    case 'schnee': return 'schnee'
    case 'regen': return 'regen'
    case 'gewitter': return 'blitz'
    case 'nebel': return 'nebel'
    case 'wind': return m.season === 'fruehling' ? 'blueten' : 'blaetter'
    case 'sonne': return m.isNight ? 'sterne' : 'sonne'
    default:
      if (m.feast === 'weihnachten') return 'schnee'
      return m.isNight ? 'sterne' : m.season === 'herbst' ? 'blaetter' : m.season === 'fruehling' ? 'blueten' : 'keiner'
  }
}
