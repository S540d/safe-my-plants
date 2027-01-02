# Safe My Plants – CLAUDE.md

## Projektbeschreibung

Topfpflanzen-Companion-App für Android. Zielgruppe: **Anfänger**, deren Pflanzen immer wieder eingehen (meist durch falsches Gießen oder falschen Standort). Zeigt Pflegehinweise, Ampel-Status für Gieß-/Düngeintervalle, Krankheitsbilder und Fotos. Nutzer legen Pflanzen aus ~30 eingebauten Templates an (kein Backend, kein Cloud-Build, kein PIN/Admin-Bereich).

## Workflow-Regeln (verbindlich)

- **PRs immer gegen `testing`**, niemals direkt gegen `main`
- **Kein Merge nach `main`** ohne explizite schriftliche Erlaubnis des Nutzers
- Vor jedem PR: `git fetch origin testing` – prüfen ob Basis aktuell ist, ggf. rebasen
- CI-Checks und Copilot-Review abwarten; Suggestions prüfen und sinnvolle umsetzen
- Nach jedem Merge: `.claude/memory.md` mit relevanten Änderungen aktualisieren
- Für den vollständigen automatisierten Workflow: `/pr` verwenden

## Öffentliches Repository – Datenschutz

Das Repository ist öffentlich. Keine vollständigen Implementierungsdetails (Schemata, Algorithmen, interne Architekturentscheidungen) in README oder öffentliche Docs – diese gehören in CLAUDE.md oder `.claude/memory.md`.

## Tech Stack

- React Native + Expo 57 (TypeScript)
- Expo Router (file-based routing, reine Stack-Navigation – kein Tab-Footer, Menü über ⋮ im Header)
- AsyncStorage (lokale Datenpersistenz)
- expo-image-picker (Fotos)
- expo-font + `@expo-google-fonts/fraunces` (Display-Schrift, lokal gebündelt), `@expo/vector-icons` (Ionicons, nur Outline)
- react-native-reanimated (Micro-Animationen: Karten-Eintritt, Press-Feedback via `AnimatedPressable`)
- expo-notifications (tägliche Sammel-Erinnerung), expo-sharing + expo-document-picker (JSON-Export/-Import)

## Designsprache (gemeinsam mit Pflanzkalender)

- Farben nur über `useThemeColors()`; Werte kommen aus `src/constants/brandPalette.ts` – **wertgleich mit Pflanzkalender halten**.
- UI-Icons nur über `Icon` (`src/components/Icon.tsx`), keine Emojis in der Oberfläche; Screen-Köpfe über `ScreenHeader`.
- Wikimedia-Templatebilder brauchen Namensnennung: `getPhotoCredit()` + `photoCredits.ts` (generiert via `node scripts/fetch-photo-credits.js`).

## Dependency-Pflege

- `npm audit` regelmäßig prüfen. Wenn Vulnerabilities nur in transitiven Build-Tooling-Deps
  stecken (z. B. `@expo/cli` → `xcode`/`@expo/xcpretty`), **kein** SDK-Downgrade – stattdessen
  `overrides` in `package.json` auf die gepatchte Version pinnen (siehe `uuid`, `js-yaml`).
  Vor dem Pinnen prüfen, ob App-Code das Paket direkt importiert.

### Checkliste vor jedem neuen `overrides`-Eintrag

1. **Modulformat prüfen** – wechselt die gepatchte Version von CommonJS zu ESM?

   ```bash
   npm view <paket>@<version> type exports
   ```

   `type: "module"` bei einem Konsumenten, der per `require()` lädt, ist ein **stiller
   Runtime-Breaker**: `npm audit`, `tsc` und Jest laufen grün durch, die App bricht erst zur
   Laufzeit. Gegenprobe nach `npm install`:

   ```bash
   node -e "const m=require('<konsument>'); /* typischen Aufruf ausführen */"
   ```

2. **Override so eng wie möglich scopen.** Nicht global pinnen, wenn nur ein Konsument betroffen
   ist – sonst werden unbeteiligte Pakete über Major-Grenzen gehoben:

   ```jsonc
   "overrides": { "plist": { "@xmldom/xmldom": "^0.9.12" } }
   ```

   Vorher prüfen, welche Konsumenten überhaupt in der Advisory-Range liegen (`npm ls <paket>`).

3. **Lockfile gegenprüfen.** Ein `^`-Range garantiert keine gepatchte Version – das Lockfile kann
   auf einer älteren, im Range liegenden Version einfrieren (so geschehen bei `js-yaml` 4.3.0,
   PR #140). Nach `npm install` prüfen, welche Version tatsächlich aufgelöst wurde.

4. **Nicht jede Advisory ist den Fix wert.** Ein Runtime-Breakage in der App wiegt schwerer als
   eine moderate DoS-Advisory in einer reinen Build-/Dev-Kette. Bewusste Nicht-Fixes als
   Kommentar über dem `overrides`-Block festhalten, inklusive der Bedingung, unter der der Fix
   wieder möglich wird.

## Projektstruktur

```
app/               – Expo Router Screens: index, add-plant, manage-plants, stats, settings, onboarding; Dynamic: plant/[id]
src/
  components/      – PlantCard, QuickActionBar, ScreenHeader, Icon, HeaderMenu, TrafficLight, …
  contexts/        – PlantContext (CRUD + Persistenz + CareLog-Writes + Migrationen)
  hooks/           – useCareStatus, usePreferences, useCareLog, useNotificationScheduler, …
  types/           – plant.ts, careLog.ts (CareAction, CareActionType)
  constants/       – plantTemplates.ts (~30 Templates), defaultPlants.ts (Musterpflanzen), theme.ts
  services/        – storage.ts (AsyncStorage-Wrapper), exportImport.ts
  utils/           – plantFilter.ts, id.ts
  i18n/            – translations.ts (DE/EN)
```

## Entwicklung starten

```bash
npm install
npx expo start          # Expo Go / Dev-Server
npx expo start --android  # direkt im Android-Emulator
```

## Android-Build (lokal, kein EAS)

> Die `/build-android`-Skill deckt dieses Projekt **nicht** ab. Maßgeblich ist der Ablauf in
> [`docs/ANDROID_BUILD.md`](docs/ANDROID_BUILD.md) (versionCode prüfen → Prebuild → **Signing
> injizieren** → Build → Fingerprint prüfen → Archivieren/Upload → Tag).

Kernregeln (nicht überspringen):

- `versionCode` bei **jedem** Upload +1, als eigener Commit vor dem Build (verbrauchte Codes sind nie wiederverwendbar).
- `expo prebuild` signiert den Release-Build mit dem **Debug-Key** – Signing-Config nach **jedem** Prebuild neu injizieren, sonst lehnt Play den AAB ab (Build läuft trotzdem grün durch).
- Vor jedem Upload SHA256-Fingerprint gegen den Vorgänger-AAB in `aab-archive/` prüfen.
- Keystore: `Projects/Keystore/safe_my_plants.jks`, Credentials in `docs/private/CLAUDE.md` (gitignored). **Secrets nie ausgeben und nie lesen/anzeigen** – nur per Skript (`grep`/`sed`) direkt nach `android/gradle.properties` übertragen, nie als CLI-Argument (Auslöser: Issue #164, Details in `docs/private/INCIDENTS.md`).
- Git-Tag erst nach erfolgreichem Play-Upload; Regelfall `vX.Y.Z`.

## Branch-Strategie

```
main (production) ← testing ← feature/issue-XXX
```

- `testing` ist Standard-Ziel für alle PRs — nie direkt auf `main`
- `gh pr merge <nr> --squash --delete-branch` für Feature→testing
- `gh pr merge <nr> --squash` für testing→main (kein `--delete-branch`!)
- **Vor Push:** lokale Tests (`npm test`); kein Merge bei CI-Fail

## Datenmodell (Überblick)

```typescript
Plant {
  id, name, scientificName?, description
  photos: PlantPhoto[]       // { uri, takenAt } (seit Schema v3, davor: string[])
  location: 'sun' | 'partial-shade' | 'shade' | 'indoor'
  room?: string               // freier Text, seit Schema v4
  careInfo: {
    wateringFrequencyDays, wateringTips
    fertilizingFrequencyDays, fertilizingTips
    locationTips
    temperature: { min, max }
    humidity: 'low' | 'medium' | 'high'
  }
  diseases: Disease[]        // { id, name, symptoms, treatment, imageUri? }
  lastWatered?, lastFertilized?   // ISO date strings (bleiben als Schnellzugriff)
  wateringSnoozedUntil?           // ISO; gesetzt durch Fingertest („Erde noch feucht")
  createdAt, updatedAt
}

// Seit Schema v2:
CareAction {
  id: string
  plantId: string
  type: 'water' | 'fertilize' | 'repot' | 'prune' | 'note'
  timestamp: string          // ISO-8601
  note?: string
}
```

## AsyncStorage-Keys

| Key                  | Inhalt                                   |
| -------------------- | ---------------------------------------- |
| `smp-plants`         | `Plant[]`                                |
| `smp-language`       | `'de' \| 'en'`                           |
| `smp-theme`          | `'light' \| 'dark' \| 'system'`          |
| `smp-carelog`        | `CareAction[]` (seit Schema v2)          |
| `smp-schema-version` | `number` (aktuell: 5)                    |
| `smp-reminders`      | `ReminderSettings` (`{ enabled, time }`) |

`smp-admin-pin` (PIN-Funktion) und `smp-streak` (Tages-Streak) existieren nicht mehr; `usePreferences` löscht die Altwerte beim Start.

**Keine Streaks oder Serien einbauen** (Entscheidung Issue #236): Sie belohnen tägliches Gießen und damit Übergießen.

## Schema-Migration

`PlantContext.runMigrations()` führt beim App-Start eine idempotente, schrittweise Migration durch (jeder Schritt hebt `smp-schema-version` einzeln an):

- v1 → v2: bestehende `lastWatered`/`lastFertilized` werden als initiale CareLog-Einträge übernommen (IDs: `migration-water-{plantId}`, `migration-fertilize-{plantId}`, dedupliziert über vorhandene IDs)
- v2 → v3: `photos: string[]` → `photos: PlantPhoto[]` (`{ uri, takenAt }`, `takenAt` = `plant.createdAt` als Fallback)
- v3 → v4: neues optionales `room`-Feld, keine Datentransformation (fehlend = "Ohne Raum")
- v4 → v5: Pflanzen ohne Foto bekommen das Template-`imageUrl` (per Namensabgleich mit `PLANT_TEMPLATES`) als erstes Foto nachgetragen

## Speicherfehler: nie mit „leer" gleichsetzen (#237)

- `getPlants`/`getCareLog` werfen bei Lesefehlern (`STORAGE_READ_FAILED`); unbrauchbarer Inhalt wird nach `<key>-backup` kopiert. Nur „nichts gespeichert" ergibt `[]`. Neue Nutzerdaten ebenso lesen, nicht über `get()` (schluckt Fehler, nur für Einstellungen).
- `PlantContext` besitzt den Pflanzenbestand: Änderungen laufen über `change(...)` nacheinander auf dem aktuellen Stand, nie direkt `savePlants` aufrufen (auch nicht beim Import → `importPlants`). `PlantLoadErrorGate` blendet bei `loadError` die App aus.
- `SCHEMA_VERSION` (`src/utils/plantMigration.ts`) gilt für Speicher **und** Backup-Export; bei neuen Schritten auch `parseBackup` prüfen.

## CareLog-Architektur

- `src/services/storage.ts` → `addCareAction`/`addCareActions` (serialisiert, dedupliziert nach ID), `getCareLog`
- `src/hooks/useCareLog.ts` → React-Hook mit **module-level Subscriber-Pattern**: alle Instanzen bleiben via `notifyCareLogUpdate()` synchron
- `PlantContext.markWatered/markFertilized` rufen `addCareAction` + `notifyCareLogUpdate()` auf
- Neue externe Writes immer über `notifyCareLogUpdate()` abschließen

## Ampel-Logik

- **Grün (ok):** > 20% des Intervalls verbleibend
- **Gelb (soon):** 0–20% verbleibend
- **Rot (overdue):** Datum überschritten oder noch nie gegossen/gedüngt (`lastWatered`/`lastFertilized` fehlt → direkt `overdue`)
- **Fingertest:** Fälligkeit Gießen = max(letztes Gießen + Intervall, `wateringSnoozedUntil`). „Erde noch feucht" (`PlantContext.snoozeWatering`) setzt den Snooze auf 25 % des Intervalls, begrenzt 2–7 Tage (`getSnoozeDays`); `markWatered` setzt ihn zurück. Nicht im CareLog protokolliert.

Berechnung in `src/hooks/useCareStatus.ts`.

## Pflanzen verwalten

Kein PIN, kein Admin-Bereich. `add-plant.tsx` legt Pflanzen aus Templates (Suche + Raum) an, `manage-plants.tsx` bearbeitet/löscht sie. Erreichbar über das ⋮-Menü im Header.

## Feature-Roadmap (GitHub Issues: s540d/safe-my-plants)

Die ursprüngliche Roadmap (Issue #16, Features #2–#15: CareLog, Dashboard, Suche/Filter, Reminder-Banner, Quick-Actions, Foto-Galerie, Theme/Dark-Mode, Animationen, Notizen, Onboarding, Statistik, Templates, Push-Erinnerung, Export/Import) ist **vollständig umgesetzt und geschlossen**. Offen ist nur das Tracking-Issue #85 (Play-Store-Launch).

### Produktausrichtung: Anfänger

Hebel gegen eingehende Pflanzen (Reihenfolge der Umsetzung):

1. **Fingertest** – „Erde noch feucht" verschiebt die Gießerinnerung (statt Rot = „jetzt gießen") → ✅ PR #180. Snooze wird bewusst **nicht** im CareLog protokolliert.
2. **Pflegedaten der Templates gegen Quellen prüfen** (v. a. Gießintervalle) → Issue #184, offen.
3. **Problem-Ratgeber nach Symptom** (gelbe Blätter, braune Spitzen, Schimmel, …), unabhängig vom pro-Pflanze-Feld `diseases` → ✅ PR #183 (`app/symptom-guide.tsx`, Inhalte in `src/constants/symptomGuide.ts`, Link auch in der Pflanzen-Detailansicht).
4. Zurückgestellt: Statistik ausbauen (ohne Streaks, siehe AsyncStorage-Keys), weitere Animationen, Onboarding-Ausbau.

### Ad-hoc / Maintenance

| Issue/PR | Thema                                                            | Status                  |
| -------- | ---------------------------------------------------------------- | ----------------------- |
| #52      | npm audit fix (uuid/js-yaml via `overrides`, kein SDK-Downgrade) | ✅ merged (PR #83)      |
| #77      | UI-Verbesserung / Micro-Animationen                              | ✅ merged (PR #82, #83) |
| PR #181  | Admin-/PIN-Rückbau (`admin.tsx`, `PinGuard`, `smp-admin-pin`)    | ✅ merged               |

## Spätere Zusammenführung mit Pflanzkalender

- Gleiche `PlantLocation`-Typen
- Plant-IDs als UUIDs (universal)
- JSON-Export-Struktur kompatibel haltbar
- CareLog-Einträge enthalten `plantId` als UUID → direkt portierbar

<!-- GLOBAL POLICY:START -->

## Backup-Modell (Testphase seit 2026-12-17) – hier später weitermachen

Synology Drive soll den Projektordner (inkl. `node_modules`) künftig **nicht** mehr
synchronisieren. Gesichert wird nur noch, was nicht in Git liegt (Keystore, credentials,
`aab-archive/`, `docs/private/`, Store-Assets): unter `private/` – ein gitignorter Symlink auf
`~/Documents/Programmierung/_private/<Repo>/`, den Drive sichert.

- **Stand:** Pilot nur in EnergyPriceGermany (PR #584). Dieses Repo ist **noch nicht** umgestellt.
  Signing-Keystores liegen bereits zentral in `_private/Keystore/`; `Projects/Keystore` ist ein
  Symlink darauf, bestehende Pfade funktionieren weiter.
- **Weiter erst nach** dem nächsten erfolgreichen Android-Build über die neuen Pfade. Dann:
  Regel in project-templates, Skript `link-private.sh`, dieses Repo umstellen (Pfade in
  CLAUDE.md/Skripten/Skills auf `private/…`), zuletzt `/Programmierung/Projects` in Drive abwählen.
- **Fallstrick:** Einen von Drive synchronisierten Ordner nie in einem Schritt durch einen
  gleichnamigen Symlink ersetzen – Drive legt dann eine `…_Conflict`-Kopie an und holt den leeren
  Ordner zurück. Erst verschieben, Drive-Sync abwarten, dann Symlink setzen.

## [GLOBAL POLICY]

> Automatisch synchronisiert aus project-templates (Issue #7). Nicht manuell editieren –
> Änderungen hier werden beim nächsten Sync überschrieben. Quelle anpassen statt lokal.

- PRs immer gegen `testing`, nie direkt gegen `staging` oder `main`
- Merge auf `main` nur mit expliziter schriftlicher Freigabe
- `--delete-branch` nur für Feature-Branches (nie staging/testing)
- **Lokales Branch-Cleanup:** `main` und `testing` NIE löschen — auch nicht beim Bulk-Delete verwaister `[gone]`-Branches. Ein fehlender `origin/main`/`origin/testing` ist ein **wiederherzustellender Defekt** (lokal behalten, nach origin zurückpushen), kein Aufräum-Signal.
- `--no-verify` nur auf explizite Bitte
- **Vor jedem Push: lokale Tests ausführen** (`npm test` bzw. projektspezifischer Test-Befehl) – kein Push ohne grüne lokale Tests
- **Kein Merge bei CI-Fail** – Branch Protection erzwingt das technisch; nie mit `--admin` umgehen außer auf explizite Bitte
- **Zugehöriges Issue beim Merge schließen** (Issue #111): `Closes #X` im PR-Body greift nur beim Merge in den Default-Branch (`main`) — bei PRs nach `testing` also **nie**. Das Issue nach dem Merge manuell schließen (`gh issue close <N> -c "Umgesetzt in #<PR>, gemergt nach \`testing\`."`), sonst bleiben erledigte Issues offen liegen. Ausnahme: Sammel-/Meta-Issues, die ein Teil-PR nur anteilig abarbeitet — die bleiben offen. `Closes #X` trotzdem im PR-Body lassen: es erzeugt die sichtbare Verknüpfung.
- **Vor dem Start an einem offenen Issue** (Issue #152): prüfen, ob ein Branch/PR `feature/issue-<N>-*` existiert und bereits in `testing` gemergt ist (`gh pr list --state all --search "issue-<N>"`). Offene Checkboxen ≠ offene Arbeit — sonst wird Erledigtes doppelt umgesetzt.

## [ANDROID BUILD – PFLICHTREGELN]

- **Neue Node-Major-Version (#195):** Vor dem ersten Release-AAB auf einer neuen Node-Major-Version (z. B. Wechsel von `.nvmrc` 22 → 26) zuerst ein **Test-AAB** bauen – lokal, ohne Upload, auf dem Gerät installieren und durchklicken. Erst danach das reguläre Release-AAB.
- **Git-Tag** nach jedem Play-Store-Upload setzen: `git tag vX.Y.Z && git push origin vX.Y.Z` – der Tag markiert den tatsächlich veröffentlichten Stand und dient als Changelog-Baseline für den nächsten Build
- **EAS Local Build (DrawFromMemory):** Workingdir vor jedem Build leeren: `rm -rf ~/tmp/eas-build && mkdir -p ~/tmp/eas-build` – ein nicht-leeres Verzeichnis bricht den Build sofort ab
- **Disk-Check vor jedem Android-Build: mind. 20 GB frei**, sonst abbrechen. Der Gradle-Cache wird nach jedem Build geleert (siehe nächster Punkt), der Build lädt ~7 GB Abhängigkeiten neu und braucht zusätzlich Platz für native Builds (Skia/CMake, EAS-Arbeitskopie ~6 GB). 16 GB Start-Puffer reichten am 2026-12-15 nur knapp. Freigegeben ohne Rückfrage: `npm cache clean --force && rm -rf ~/.npm/_npx`; alles andere (Docker, `node_modules`, SDK-Teile) nur nach Rückfrage
- **Build-Caches nach erfolgreichem Release-Build freigeben:** Releases kommen ca. 1×/Monat oder seltener – `~/.gradle/caches`, EAS-Arbeitskopie und generierte `android/`-/`build/`-Ordner nach Build + Archivierung löschen (`~/.gradle/wrapper`, Keystores, `aab-archive/` bleiben). Bei fehlgeschlagenem Build Caches behalten. Im Android-SDK nur die tatsächlich genutzte NDK-Version behalten (je ~2,4 GB). Ablauf: `build-android`-Skill, Schritt 11
- **JAVA_HOME** für EAS/Expo-Builds explizit auf Android Studio JBR setzen: `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`
- **Gradle-Lock nach Absturz:** Bei "Cannot lock file hash cache"-Fehler Daemons stoppen: `pkill -f GradleDaemon`, dann Workingdir leeren und neu starten
- **AAB-Archiv:** Gebaute Release-AABs in einem **gitignored** `aab-archive/`-Verzeichnis im Repo-Root ablegen (in `.gitignore` aufnehmen – AABs sind 3–110 MB und gehören nie in die Git-History). Benennung: `<Projekt>-vX.Y.Z-vc<versionCode>-YYYY-MM-DD.aab`. **Retention: max. 2 Dateien** (aktuelles Release + ein Vorgänger für schnelles Rollback); ältere AABs löschen. Der Git-Tag `vX.Y.Z` ist die eigentliche Release-Baseline – ältere AABs lassen sich daraus jederzeit neu bauen.

## [CLAUDE.MD-WARTUNG]

- **CLAUDE.md bleibt bei maximal 300 Zeilen** (Issue #160): Sie wird bei jeder Session vollständig in den Kontext geladen. Beschreibt ein Abschnitt einen konkreten Vorfall, gehören maximal 2-3 Zeilen (Kernregel + kurzer Auslöser-Kontext) + ein Link auf `docs/private/INCIDENTS.md` hinein; aktuell gültiges Architektur-/Prozesswissen, das kein Vorfall ist, aber zu ausführlich für CLAUDE.md, gehört in versionierte `docs/*.md`-Dateien (z. B. `docs/ARCHITECTURE.md`). Die Schwelle ist ein Prüf-Auslöser, kein Zwang, bewusst dort gehaltenes, aktuelles Architekturwissen aus CLAUDE.md zu verdrängen. Aktiv gekürzt wird erst ab 500 Zeilen; Dateien zwischen 300 und 500 Zeilen werden im Turnus nicht angefasst. Ausführlicher Prozess, Checkliste und Stand pro Projekt: https://github.com/S540d/project-templates/blob/main/dev-standards/claude-md-maintenance.md
- **`docs/private/INCIDENTS.md` ist bewusst gitignored** — reine lokale Gedächtnisstütze wie Memory, kein Teil des geteilten Repo-Zustands. In jedem Projekt mit dieser Datei muss `.gitignore` einen Eintrag `docs/private/` enthalten; existiert die Datei bereits versioniert (z. B. als `docs/INCIDENTS.md`), gehört sie nach `docs/private/` verschoben und per `git rm --cached` aus dem Tracking genommen.
- **Regelmäßig `/simplify` auf CLAUDE.md ausführen**, nicht nur einmalig beim Überschreiten der Schwelle — Ziel ist dauerhaft niedriger Token-Verbrauch pro Session statt zyklischem Anwachsen und Zurückkürzen in großen Sprüngen.

## [CODE HEALTH AUDIT]

- **Wiederkehrendes Code-Health-Audit** (Ballast/Architektur: God Components, Boilerplate-Duplikation, toter Code, Dependency-Bloat, Test-Integrität, Design-Konsistenz, Bundle-Größe) alle ~3 Monate oder ~15 gemergte Feature-PRs (je nachdem was zuerst eintritt). Checkliste + Ablauf: https://github.com/S540d/project-templates/blob/main/dev-standards/code-health-audit.md — Ergebnis ist immer ein Issue im jeweiligen Projekt-Repo, nie in project-templates.

## [SIMPLIFY-AUDIT]

- **Wiederkehrender `/simplify`-Durchlauf auf den Quellcode** (Reuse, Simplification, Efficiency, Altitude) alle ~3 Monate oder ~15 gemergte Feature-PRs (je nachdem was zuerst eintritt), gleiche Kadenz wie das Code-Health-Audit. Anders als dieses wendet er die Fixes direkt an: Ergebnis ist ein PR gegen den projektüblichen Ziel-Branch, nur kleine, verhaltensneutrale Refactorings (bei Unsicherheit Finding auslassen). Ablauf: https://github.com/S540d/project-templates/blob/main/dev-standards/simplify-audit.md

## [ÜBER-ABSCHNITT]

- **Einheitlicher „Über"-Abschnitt im Settingsmenü** (Issue #150): Jedes Web-Projekt zeigt „Über" als Eintrag in einem `⋮`-Settingsmenü (kein Footer — wird bei Bedarf neu angelegt, auch für aktuell menülose Projekte). Fester Vollausbau: App-Name, Version, Impressum, Datenschutz, Quellcode, Play Store, Feedback — nicht zutreffende Felder werden weggelassen, nie umsortiert. Spezifikation: https://github.com/S540d/project-templates/blob/main/dev-standards/about-section.md — Umsetzung ist immer ein Issue im jeweiligen Projekt-Repo, nie in project-templates.

## [CI – CACHE-CLEANUP]

- **Cache-Cleanup-Workflow** (`.github/workflows/cache-cleanup.yml`) in jedem Repo mit GitHub-Actions-Caches: löscht wöchentlich (So 03:00 UTC) bzw. on-demand alle Action-Caches älter als der jeweils letzte Lauf. GitHub-Limit ist 10 GB pro Repo – ohne Cleanup laufen Build-Caches (node_modules, Gradle, Expo) voll und verdrängen frische Einträge. Vorlage: `cache-cleanup.yml` in project-templates.

## [COMMUNITY-STANDARDS]

- **Einheitliche Community-Dateien** (Issue #196): `CODE_OF_CONDUCT.md` und `CONTRIBUTING.md` liegen **zentral** in `S540d/.github` und gelten für alle Repos ohne eigene Datei — keine projekteigenen Kopien anlegen. `SECURITY.md` (Vorlage `automation-templates/SECURITY.md`) und `LICENSE` liegen je Repo. Lizenz-Standard ist **PolyForm Noncommercial 1.0.0** (`package.json`: `PolyForm-Noncommercial-1.0.0`); Drittinhalte mit eigener Lizenz separat ausweisen.
- **Keine Issue-/PR-Templates** (`.github/ISSUE_TEMPLATE/`, `PULL_REQUEST_TEMPLATE*`): werden nicht genutzt und nicht angelegt. Checklisten gehören nach `docs/`, nicht nach `.github/ISSUE_TEMPLATE/`.
- **Repo-Description** (GitHub-Einstellung) ist gesetzt und enthält **nur funktionale Hinweise für Anwender** (eine Zeile, kein Tech-Stack, keine Setup-/Clone-Hinweise).

<!-- GLOBAL POLICY:END -->
