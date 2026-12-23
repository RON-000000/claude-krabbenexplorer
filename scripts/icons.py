"""Writes hooks/icons.ts: a choice of the icons of Material Icon Theme (MIT) with the names each belongs to.
Run: python3 scripts/icons.py <folder of the unpacked npm package material-icon-theme>"""
import json, re, sys
from pathlib import Path

pack = Path(sys.argv[1])
theme = json.loads((pack / 'dist/material-icons.json').read_text())
defs = theme['iconDefinitions']
FILES = '''typescript typescript-def react_ts react javascript python python-misc jupyter rust go svelte vue vue-config astro angular solid docker git nodejs npm yarn pnpm bun deno tsconfig jsconfig
tailwindcss postcss sass less css css-map html pug handlebars json json_schema yaml toml xml markdown mdx readme changelog license todo contributing document pdf word table powerpoint image svg font audio video zip
settings tune lock key certificate database prisma supabase vercel netlify firebase graphql http console powershell command swift kotlin java gradle maven csharp visualstudio cpp c h hpp cmake makefile php laravel ruby
gemfile lua dart dart_generated elixir erlang haskell scala clojure r julia perl zig nim fsharp assembly fortran matlab unity godot 3d shader blender minecraft exe dll apk log diff test-ts test-js test-jsx jest vitest playwright cypress
eslint prettier editorconfig stylelint biome babel webpack vite rollup rolldown turborepo nx next nuxt remix gatsby storybook sentry claude cursor copilot gemini-ai robots webassembly wrangler renovate dependabot codeowners favicon url
email lib hex uml drawio figma adobe-photoshop adobe-illustrator sketch latex tex bibliography nix terraform kubernetes helm ansible github-actions-workflow gitlab azure-pipelines jenkins circleci hosts disc
architecture template search coldfusion processing arduino raspberry-pi mojo solidity caddy nginx xaml razor twig liquid mermaid excalidraw typst slint'''.split()
FOLDERS = '''src test docs images css scripts typescript javascript components views public dist lib utils config api app controller database server client hook node node-modules vscode github git claude assets audio video font
content layout middleware packages plugin theme types resource template log temp tools vercel supabase prisma python ios android macos shared store svg json helper export import upload download home admin archive backup benchmark context core
docker examples features functions global i18n include interface mappings messages mock mobile project react-components routes rules sass secure skills sql tasks unity update webpack windows'''.split()
picked = [n for n in FILES if n in defs] + ['file', 'folder', 'folder-open'] + [f'folder-{n}{o}' for n in FOLDERS if f'folder-{n}' in defs and f'folder-{n}-open' in defs for o in ('', '-open')]
missing = [n for n in FILES if n not in defs] + [n for n in FOLDERS if f'folder-{n}' not in defs]
have = set(picked)

def art(name):
    svg = (pack / 'icons' / Path(defs[name]['iconPath']).name).read_text()
    box = re.search(r'viewBox="([^"]+)"', svg).group(1)
    # Presentation attributes on the root count for what it holds, so they move to a group.
    root = re.search(r'<svg([^>]*)>', svg).group(1)
    keep = ' '.join(f'{k}="{v}"' for k, v in re.findall(r'\b(fill|stroke|fill-rule|clip-rule|stroke-width|stroke-linejoin|stroke-linecap|stroke-miterlimit)="([^"]*)"', root))
    inner = re.sub(r'<!--.*?-->|<title>.*?</title>', '', svg[svg.index('>', svg.index('<svg')) + 1:svg.rindex('</svg>')], flags=re.S).strip()
    # A name nothing refers to can go; one that is referred to would clash where a drawing holds many icons.
    if 'url(' not in inner and 'href=' not in inner:
        inner = re.sub(r'\sid="[^"]*"', '', inner)
    return [box, f'<g {keep}>{inner}</g>' if keep else inner]

icons = {n: art(n) for n in picked}
odd = [n for n, (_, a) in icons.items() if 'id="' in a or 'url(' in a or '<style' in a or len(a) > 4000]
for n in odd:
    del icons[n]
have = set(icons)
extensions = {k.lower(): v for k, v in theme['fileExtensions'].items() if v in have}
names = {k.lower(): v for k, v in theme['fileNames'].items() if v in have and '/' not in k}
folders = {k.lower(): v for k, v in theme['folderNames'].items() if v in have and f'{v}-open' in have and '/' not in k}
# VS Code knows these by language, so the theme lists no extension for them.
for ext, icon in dict(ts='typescript', mts='typescript', cts='typescript', js='javascript', mjs='javascript', cjs='javascript', tsx='react_ts', jsx='react', py='python', rs='rust', go='go', java='java', kt='kotlin', swift='swift', cs='csharp', cpp='cpp', cc='cpp', c='c', h='h', hpp='hpp', php='php', rb='ruby', lua='lua', dart='dart', sh='console', zsh='console', bash='console', ps1='powershell', css='css', scss='sass', sass='sass', less='less', html='html', json='json', jsonc='json', yaml='yaml', yml='yaml', toml='toml', xml='xml', md='markdown', sql='database', svelte='svelte', vue='vue', r='r', jl='julia', pl='perl', ex='elixir', hs='haskell', scala='scala', tex='tex', diff='diff', dockerfile='docker', txt='document', png='image', jpg='image', svg='svg', pdf='pdf', csv='table', env='tune').items():
    if icon in have:
        extensions.setdefault(ext, icon)
for name in ('.env', '.env.local', '.env.example', '.env.development', '.env.production'):
    names.setdefault(name, 'tune')
dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
Path(__file__).parent.parent.joinpath('hooks/icons.ts').write_text(f'''// Generated by scripts/icons.py from Material Icon Theme {json.loads((pack / 'package.json').read_text())['version']}, copyright Material Extensions, MIT License.
// See ICONS-LICENSE. https://github.com/material-extensions/vscode-material-icon-theme
export const ICONS: Record<string, readonly [box: string, art: string]> = {dump(icons)}
export const BY_EXTENSION: Record<string, string> = {dump(extensions)}
export const BY_NAME: Record<string, string> = {dump(names)}
export const BY_FOLDER: Record<string, string> = {dump(folders)}
''')
print(len(icons), 'icons,', len(extensions), 'extensions,', len(names), 'names,', len(folders), 'folders; not in the theme:', *missing, '; left out:', *odd)
