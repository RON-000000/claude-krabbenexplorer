export type Found = { path: string; name: string; dir: string }

/** Files whose path holds every word typed; a hit in the name comes before one in a folder. */
export function search(files: readonly string[], query: string, limit = 60): Found[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const hits: { rank: number; path: string }[] = []
  for (const path of files) {
    const low = path.toLowerCase()
    if (!words.every(w => low.includes(w))) continue
    const name = low.slice(low.lastIndexOf('/') + 1)
    const first = words[0] as string
    hits.push({ path, rank: name === first ? 0 : name.startsWith(first) ? 1 : words.every(w => name.includes(w)) ? 2 : name.includes(first) ? 3 : 4 })
  }
  return hits
    .sort((a, b) => a.rank - b.rank || a.path.length - b.path.length || a.path.localeCompare(b.path))
    .slice(0, limit)
    .map(({ path }) => ({ path, name: path.slice(path.lastIndexOf('/') + 1), dir: path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '' }))
}

/** Files that hold keys are never opened here, so none shows up on a shared screen. */
export const isPrivate = (path: string): boolean => {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase()
  if (/\.(example|sample|template|dist)$/.test(name)) return false
  // `prod.env` and `.env.local`, but not code such as `env.ts`.
  if (/\.env(\.|$)/.test(name) || /^(env|\.envrc|\.dev\.vars(\..+)?|\.git-credentials|\.pypirc|credentials\.json|service[-_]?account.*\.json)$/.test(name)) return true
  return /\.(tfvars|tfvars\.json|pem|key|p12|pfx|keystore|jks|kdbx)$/.test(name) || /^id_(rsa|dsa|ecdsa|ed25519)$/.test(name) || /^(\.npmrc|\.netrc|\.pgpass|credentials|secrets?\.(json|ya?ml|toml))$/.test(name)
}

export type View = 'text' | 'markdown' | 'svg' | 'png' | 'none'
export function viewOf(path: string): View {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase()
  if (ext === 'md' || ext === 'mdx') return 'markdown'
  if (ext === 'svg') return 'svg'
  if (ext === 'png') return 'png'
  return /^(jpe?g|gif|webp|avif|heic|ico|bmp|tiff?|pdf|zip|gz|tgz|7z|rar|mp[34]|mov|webm|wav|m4a|flac|woff2?|ttf|otf|eot|docx?|xlsx?|pptx?|exe|dll|dylib|so|wasm|sqlite|db|stl|3mf|step|blend|psd|ai)$/.test(ext) ? 'none' : 'text'
}

export const MAX_CHARS = 60_000
/** The start of a long text, cut at a line, and how many lines are left out. */
export function headOf(text: string): { text: string; left: number } {
  const clean = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
  if (clean.length <= MAX_CHARS) return { text: clean, left: 0 }
  const at = clean.lastIndexOf('\n', MAX_CHARS)
  const cut = at > 0 ? at : MAX_CHARS
  return { text: clean.slice(0, cut), left: clean.slice(cut).split('\n').length - 1 }
}

/** The hunks of one file's `git diff`, without the lines above them. */
export const hunksOf = (diff: string): string => {
  const at = diff.search(/^@@ /m)
  return at < 0 ? '' : diff.slice(at)
}
