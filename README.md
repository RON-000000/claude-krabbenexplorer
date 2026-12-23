# Krabbenbaum

![Drei Krabben arbeiten an verschiedenen Dateien im Baum](docs/krabbenbaum.svg)

Ein Dateibaum für Claude Code, in dem Krabben sitzen. Man sieht live, an welcher Datei Claude gerade arbeitet, und jeder Sub-Agent hat seine eigene Krabbe.

- Die Pose zeigt die Tätigkeit: Buch beim Lesen, Stift beim Schreiben, Hammer beim Umbauen.
- Ordner öffnen sich von selbst, wenn darin gearbeitet wird. Ist ein Ordner zu, sitzt die Krabbe auf dem Ordner.
- Violetter Punkt: gelesen. Oranger Punkt: geändert. M, N und D zeigen den Git-Stand.
- Ein Klick auf eine Datei setzt sie als `@Pfad` ins Eingabefeld.
- «Nur berührte» blendet alles aus, was Claude nicht angefasst hat.

`/baum` öffnet den Baum. Läuft auch [Krabbenteam](https://github.com/RON-000000/claude-krabbenteam), sind es in beiden dieselben Krabben.

Die Mod macht keine KI-Aufrufe und greift nicht aufs Netz zu. Sie liest Ordnerlisten und den Git-Status, aber nie den Inhalt deiner Dateien. Bei Shell-Befehlen erkennt sie nur einfache Blicke in eine Datei wie `cat datei`.

## Installieren

```bash
claude plugin marketplace add RON-000000/claude-krabbenbaum
```

```bash
claude plugin install krabbenbaum@claude-krabbenbaum
```

In der Desktop-App geht es auch über + neben dem Eingabefeld, dann Plugins, «Add marketplace» mit `RON-000000/claude-krabbenbaum` und «Add plugin».

## Lieblingskrabbe

Im [Krabben-Studio](https://claude.ai/artifact/U2SLPkFUeryKgRmyCkurtN) hat jede Krabbe einen Code. Eine gewählte Lieblingskrabbe gilt in allen Krabben-Mods: mit `/krabben <Code>` in Krabbenteam oder «Überall verwenden» im Konfigurator der Kulissen. Gespeichert wird sie in `~/.claude/krabbe.json`. Ohne Lieblingskrabbe lost die Mod eine aus und zieht sie passend zur Aufgabe an.

## Herkunft

Eigene Umsetzung. Die Idee eines lebendigen Dateibaums kennt man von [Filetree](https://github.com/data-goblin/claude-code-filetree) von Kurt Buhler, das deutlich mehr kann (Suche, Diff, Vorschau). Die Figuren sind selbst gezeichnet und eng an das Maskottchen von Claude Code angelehnt, das Anthropic gehört. Das Projekt steht in keiner Verbindung zu Anthropic. Lizenz des Codes: MIT
