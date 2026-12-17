# AGENTS.md

Leitfaden für Coding-Agents und Entwickler. Bitte vor Änderungen lesen und bei strukturellen Änderungen aktuell halten.

## Projekt

Web-App (PWA) „Bücher“ zum Verwalten der eigenen Bücher (Bibliothek) und einer Wunschliste.
Bücher werden per Titel, Autor oder ISBN gesucht oder per Barcode-Scan (Kamera) hinzugefügt.
Die Daten liegen pro Benutzer in Supabase. Eine frühere native iOS-App (SwiftUI) wurde entfernt; sie steht in der Git-Historie.

## Sprachregeln

- **Code** (Typen, Variablen, Funktionen, Dateinamen, Kommentare, Commit-Messages): **Englisch**.
- **Sichtbarer UI-Text** (Labels, Fehlermeldungen, Accessibility-Texte, Manifest): **Deutsch**, direkt als Literale im HTML-Template bzw. im Code.

## Secrets (öffentliches Repo!)

- Nie Secrets einchecken. `.env*` ist git-ignoriert, nur `apps/web/.env.example` (Platzhalter) ist eingecheckt.
- Im Frontend ist nur der **publishable/anon Key** erlaubt (`VITE_SUPABASE_PUBLISHABLE_KEY`). Er ist öffentlich by design;
  der Schutz kommt ausschließlich von **Row Level Security**. Der `service_role`/secret Key gehört nie ins Frontend oder Repo.
- Build-Werte für GitHub Pages liegen als Actions-Secrets (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).

## Tech-Stack

- Monorepo mit npm workspaces: `apps/web` (Frontend), `supabase/` (Datenbank).
- Frontend: Vanilla TypeScript (strict), Vite, `vite-plugin-pwa` (Service Worker, Manifest, Icons aus `public/icon.svg`
  via `@vite-pwa/assets-generator`), kein UI-Framework.
- Backend: Supabase (Postgres + Auth E-Mail/Passwort + RLS), Zugriff direkt aus dem Browser über `@supabase/supabase-js`.
- Hosting: GitHub Pages unter `/buecher/` (Base-Pfad in `apps/web/vite.config.ts`), Deployment via `.github/workflows/deploy.yml`.
- Metadaten-Quellen (beide ohne API-Key, beide erlauben CORS), kombiniert in `FallbackBookSearchService`:
  1. [DNB SRU](https://services.dnb.de/sru/dnb) (`DnbService`) – Hauptquelle für deutsche Bücher; Deutsch wird im Ranking bevorzugt (`dc:language`). Der DNB-Cover-Dienst (`portal.dnb.de/opac/mvb/cover`) liegt hinter einem Bot-Schutz (Anubis) und liefert Browsern nur eine HTML-Prüfseite – daher **nicht nutzbar**; Cover kommen per ISBN von Open Library (`covers.openlibrary.org/b/isbn/…?default=false`, lückenhaft und rate-limitiert, Platzhalter bei 404)
  2. [Open Library](https://openlibrary.org/dev/docs/api/search) (`OpenLibraryService`) – Fallback bei 0 Treffern oder Fehler (v. a. internationale Bücher)
- Barcode-Scan: `@zxing/browser` (nur EAN-13), lazy geladen. Safari unterstützt `BarcodeDetector` nicht. Kamera braucht HTTPS (oder localhost).

## Befehle

```sh
npm install
cp apps/web/.env.example apps/web/.env.local   # Supabase-URL und publishable Key eintragen
npm run dev          # Dev-Server
npm test             # Vitest (jsdom)
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run build        # Typecheck + Produktions-Build nach apps/web/dist
```

Datenbank-Änderungen immer als neue, datierte Datei in `supabase/migrations/` (nie bestehende Migrationen ändern).

## Struktur

```
apps/web/
  index.html, vite.config.ts, pwa-assets.config.ts, public/icon.svg
  src/
    main.ts, app.ts   Einstieg und Verdrahtung (Auth-Zustand -> Login oder Bibliothek)
    config.ts         Liest/validiert VITE_SUPABASE_* (null = nicht konfiguriert)
    domain/           Typen (Book, BookSearchResult, BookSearching), ISBN-Validierung, Filter-/Duplikat-Logik, Sortierung (sorting.ts)
    services/         Buchsuche hinter dem Interface BookSearching (Dnb, OpenLibrary, Fallback)
    data/             Supabase-Zugriff: BookRepository, AuthService (Interfaces + Supabase-Implementierung)
    lib/              SearchController (Debounce + Abbruch), describeError (Fehler -> deutscher Text)
    ui/               Screens (auth, library), Dialoge (add, detail, scanner), template.ts (`instantiate`, `ref`), components.ts
    test/setup.ts     Lädt die Templates aus index.html ins jsdom-Dokument
supabase/migrations/  SQL-Schema inkl. RLS-Policies; supabase/config.jsonc = CLI-Defaults für `npx supabase start` (lokal, bisher nicht ausprobiert)
.github/workflows/    ci.yml (Lint/Test/Build), deploy.yml (GitHub Pages)
```

## Architektur & Konventionen

- **Bibliothek und Wunschliste** sind dieselbe Tabelle `books` mit `status` (`owned` / `wishlist`).
- **Lesestatus**: `is_read` + optional `read_year`, nur für `owned`. Die DB erzwingt das per Check-Constraints
  (Migration `20261217000000_add_read_status.sql`); beim Verschieben auf die Wunschliste wird der Lesestatus zurückgesetzt
  (`withStatus` im Frontend, `setStatus` im Repository).
- **Sortierung** (`domain/sorting.ts`, UI in `libraryScreen.ts`): pro Liste eigene Sortierung (nach Hinzufügedatum, Titel, Autor-Nachname,
  Erscheinungsjahr, in der Bibliothek zusätzlich Lesestatus), Richtung umkehrbar. Fehlende Werte stehen immer am Ende. Nur clientseitig, nicht persistiert.
- **Abhängigkeiten über Interfaces** (`BookSearching`, `BookRepository`, `AuthService`) und Konstruktor-Injektion
  (Verdrahtung in `main.ts`), damit Tests Stubs nutzen können. Netzwerk-Parsing ist als reine Funktion testbar gehalten.
- **UI-Markup steht als HTML in `apps/web/index.html`** (`<template id="tpl-…">` plus SVG-Icon-Sprite `#icon-…`). Der Code klont ein Template
  mit `instantiate(id)`, findet Elemente über `data-ref="name"` (`ref(root, name)`) und setzt nur Texte und Event-Handler.
  Neue UI-Teile: Template in `index.html` ergänzen, nicht per `createElement`-Ketten aufbauen (Ausnahme: triviale Wrapper wie `<ul>`).
- **Kein `innerHTML`** (per ESLint verboten): Texte aus externen APIs nur über `textContent` einfügen (XSS); Templates enthalten nie Daten.
- `user_id` wird nie vom Client gesendet; die DB setzt sie per `default auth.uid()`, RLS erzwingt sie.
- Suche ist debounced (400 ms) und bricht veraltete Requests per `AbortController` ab (`SearchController`);
  Abbrüche (`AbortError`) sind keine Fehler und lösen keinen Fallback aus.
- ISBNs immer über `parseIsbn` validieren; gespeichert und verglichen wird ISBN-13.
- Duplikate: eindeutige Indizes `(user_id, isbn)` und `(user_id, external_id)`; Fehler 23505 wird zu `DuplicateBookError`.
- Fehler dem Nutzer verständlich auf Deutsch zeigen (`describeError`), keine `console.*`-Ausgaben (ESLint).
- Accessibility: dekorative Icons/Bilder `aria-hidden`, Icon-only-Buttons mit `aria-label`, Statusmeldungen mit `role`/`aria-live`.
- Dialoge sind native `<dialog>`-Elemente (`showModal()`).

## Tests

- Vitest, Dateien `*.test.ts` neben dem Code. Neue Logik (Parsing, Services, Controller, Mapper) bekommt Unit Tests.
- Kamera-Scan und echte Supabase-Calls lassen sich nur manuell (echtes Gerät / echtes Projekt) testen.

## Bekannte Einschränkungen / nächste Schritte

- Cover deutscher Bücher sind lückenhaft (Open Library kennt nicht alle ISBNs; Cover-per-ISBN ist auf ca. 100 Anfragen/5 min limitiert).
  Idee: beim Hinzufügen das Cover über die Open-Library-Suche (`cover_i`) auflösen oder die Google Books API mit referrer-beschränktem Key nutzen.
- Kein manuelles Anlegen/Bearbeiten von Büchern, keine Notizen/Bewertungen. Erscheinungsdatum = nur Jahr (Quellen liefern oft nur das).
- Offline: App-Shell ist per Service Worker gecacht, Buchdaten aber nicht (Daten kommen immer aus Supabase).
- Supabase Free Plan pausiert inaktive Projekte nach etwa einer Woche.
