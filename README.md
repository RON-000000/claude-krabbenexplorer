# Krabbenexplorer

![Drei Krabben arbeiten an verschiedenen Dateien im Baum](docs/krabbenexplorer.svg)
![Icons für Dateien und Ordner](docs/krabbenexplorer-icons.svg)
![Vorschau und Änderungen](docs/krabbenexplorer-vorschau.svg)

Ein Dateibaum für Claude Code, so vertraut wie in VS Code, nur sitzen Krabben darin. Man sieht live, an welcher Datei Claude gerade arbeitet, und jeder Sub-Agent hat seine eigene Krabbe.

- **Icons:** Viele Dateiarten, Programmiersprachen und Ordner haben ihr eigenes Icon.
- **Krabben:** Buch beim Lesen, Stift beim Schreiben, Hammer beim Umbauen. Ordner öffnen sich von selbst, wenn darin gearbeitet wird. Die Krabbe sitzt direkt neben dem Dateinamen, auch bei Dateien, die gerade erst entstehen, und in grossen Ordnern. Agenten aus einem Workflow haben ebenfalls eine.
- **Vorschau:** Ein Klick öffnet die Datei in einem eigenen Bereich, mit Farben für den Code. «Änderungen» zeigt, was seit dem letzten Commit anders ist. Nach jedem Zug und mit «Neu laden» wird eine geänderte Datei neu gelesen.
- **Suche:** Findet Dateien nach Name und Pfad im ganzen Projekt. Enter öffnet den ersten Treffer. Konnte sie nicht alle Dateien erfassen, steht das unter den Treffern.
- **Git:** M ist geändert, N ist neu, D ist gelöscht. Gelöschte Dateien bleiben bis zum Commit durchgestrichen im Baum, ein Klick zeigt ihren alten Inhalt. In einem Ordner mit mehreren Projekten gilt für jede Datei das Repository, in dem sie liegt; die Buchstaben erscheinen, sobald ein Projekt aufgeklappt ist. Violetter Punkt: Claude hat die Datei gelesen. Oranger Punkt: Claude hat sie geändert.
- **Ordnung:** nur berührte Dateien zeigen, alles zuklappen, Dateien mit Punkt am Anfang ein- und ausblenden. Von langen Ordnern erscheinen die ersten 60 Einträge, «und n weitere» zeigt mehr davon. Ist die Liste insgesamt zu lang, steht das am Ende.

`/explorer` öffnet den Baum. Läuft auch [Krabbenteam](https://github.com/RON-000000/claude-krabbenteam), sind es in beiden dieselben Krabben.

## Installieren

```bash
claude plugin marketplace add RON-000000/claude-krabbenexplorer
```

```bash
claude plugin install krabbenexplorer@claude-krabbenexplorer
```

In der Desktop-App geht es auch über + neben dem Eingabefeld, dann Plugins, «Add marketplace» mit `RON-000000/claude-krabbenexplorer` und «Add plugin».

## Lieblingskrabbe

Im [Krabben-Studio](https://claude.ai/artifact/U2SLPkFUeryKgRmyCkurtN) hat jede Krabbe einen Code. Eine gewählte Lieblingskrabbe gilt in allen Krabben-Mods: mit `/krabben <Code>` in Krabbenteam oder «Überall verwenden» im Konfigurator der Kulissen. Gespeichert wird sie in `~/.claude/krabbe.json`. Ohne Lieblingskrabbe lost die Mod eine aus und zieht sie passend zur Aufgabe an.

## Daten

Die Mod macht keine KI-Aufrufe und greift nicht aufs Netz zu. Sie liest Ordnerlisten und den Git-Status, dazu den Inhalt der Dateien, die du selbst anklickst. Dateien, in denen üblicherweise Schlüssel stehen (`.env`, `prod.env`, `*.pem`, `*.tfvars`, `credentials.json` und ähnliche), öffnet sie nicht. Bei Shell-Befehlen erkennt sie nur einfache Blicke in eine Datei wie `cat datei`.

## Herkunft

Eigene Umsetzung. Die Icons stammen aus dem [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) (MIT, siehe `ICONS-LICENSE`), `scripts/icons.py` wählt sie aus. Die Idee eines lebendigen Dateibaums kennt man von [Filetree](https://github.com/data-goblin/claude-code-filetree) von Kurt Buhler, das noch mehr kann, etwa Volltextsuche und Tastenkürzel. Die Figuren sind selbst gezeichnet und eng an das Maskottchen von Claude Code angelehnt, das Anthropic gehört. Das Projekt steht in keiner Verbindung zu Anthropic. Lizenz des Codes: MIT
