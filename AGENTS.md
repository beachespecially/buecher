# AGENTS.md

Leitfaden für Coding-Agents und Entwickler. Bitte vor Änderungen lesen und bei strukturellen Änderungen aktuell halten.

## Projekt

iOS-App „Bücher“ zum Verwalten der eigenen Bücher (Bibliothek) und einer Wunschliste.
Bücher werden per Titel, Autor oder ISBN gesucht oder per Barcode-Scan hinzugefügt.

## Sprachregeln

- **Code** (Typen, Variablen, Funktionen, Dateinamen, Kommentare, Commit-Messages): **Englisch**.
- **Sichtbarer UI-Text** (Labels, Fehlermeldungen, Accessibility-Texte, Info.plist-Texte): **Deutsch**.
  Entwicklungssprache des Projekts ist `de`; Texte stehen direkt als deutsche Literale in SwiftUI-Views.
  Falls weitere Sprachen nötig werden: auf String Catalog (`Localizable.xcstrings`) umstellen.

## Tech-Stack

- Swift 6 (strict concurrency), SwiftUI, SwiftData, Observation (`@Observable`)
- Deployment Target: iOS 17.0, nur iPhone
- Keine Third-Party-Abhängigkeiten
- Metadaten-Quellen (beide ohne API-Key), kombiniert in `FallbackBookSearchService`:
  1. [DNB SRU-Schnittstelle](https://services.dnb.de/sru/dnb) (`DNBService`) – Hauptquelle, deckt deutsche Bücher zuverlässig ab; Cover über `portal.dnb.de/opac/mvb/cover?isbn=…`
  2. [Open Library Search API](https://openlibrary.org/dev/docs/api/search) (`OpenLibraryService`) – Fallback bei 0 Treffern oder Fehler der DNB (v. a. internationale Bücher)
- Barcode-Scan: AVFoundation (`AVCaptureMetadataOutput`, EAN-13)
- Projektgenerierung: [XcodeGen](https://github.com/yonaskolb/XcodeGen) – `project.yml` ist die Quelle der Wahrheit,
  `Buecher.xcodeproj` ist **nicht** eingecheckt.

## Befehle

```sh
xcodegen generate            # Xcode-Projekt erzeugen (nach jeder Änderung an project.yml oder neuen/verschobenen Dateien)
open Buecher.xcodeproj

# Tests (Simulator ggf. anpassen: xcrun simctl list devices available)
xcodebuild test -project Buecher.xcodeproj -scheme Buecher \
  -destination 'platform=iOS Simulator,name=iPhone 17'
```

Neue Swift-Dateien werden automatisch über die Ordnerstruktur aufgenommen, danach `xcodegen generate` ausführen.
Signing-Team in Xcode setzen (bzw. `DEVELOPMENT_TEAM` in `project.yml`) für Geräte-Builds.

## Struktur

```
App/
  Core/           App-Einstieg, RootView (TabView), Environment-Keys für Services
  Models/         SwiftData-Modelle (Book, BookStatus)
  Services/       Netzwerk/Daten-Zugriff hinter Protokollen (BookSearching, DNBService, OpenLibraryService, FallbackBookSearchService)
  Utilities/      Reine Helfer ohne UI/Abhängigkeiten (ISBN-Validierung)
  Features/
    Library/      Liste (Bibliothek + Wunschliste teilen sich BookListView), Zeile, Detail
    AddBook/      Suche + Hinzufügen (View + ViewModel)
    Scanner/      Kamera-Scan (ScannerSheet = Berechtigungen/UI, BarcodeScannerView = AVFoundation)
  Resources/      Assets.xcassets
BuecherTests/     Unit Tests (Swift Testing)
```

## Architektur & Konventionen

- **Feature-basierte Ordner**; ein Typ pro Datei, Dateiname = Typname.
- **Bibliothek und Wunschliste** sind dasselbe Modell `Book` mit `BookStatus` (`owned` / `wishlist`).
  Der Status wird als `statusRawValue: String` gespeichert, weil SwiftData-Predicates Enums nicht zuverlässig unterstützen.
  Filter immer über `statusRawValue` (siehe `BookListView.init`).
- **Services hinter Protokollen** (`BookSearching`), injiziert über `EnvironmentValues` (`@Entry`), damit Tests/Previews Stubs nutzen können.
  Netzwerk-Parsing ist als `static` Funktion testbar gehalten.
- **ViewModels** (`@MainActor @Observable`) nur dort, wo es Logik/Zustand gibt (z. B. `AddBookViewModel`);
  einfache Views nutzen `@Query` / `@Environment(\.modelContext)` direkt.
- Suche ist per `.task(id:)` debounced (400 ms); `CancellationError`/`URLError.cancelled` werden ignoriert.
- ISBNs werden immer über `ISBN` validiert und als ISBN-13 gespeichert/verglichen.
- Duplikate werden beim Hinzufügen anhand `externalID` oder `isbn` erkannt (Anzeige „bereits vorhanden“).
- Kein Force-Unwrap, keine `print`-Debugausgaben; Fehler dem Nutzer verständlich auf Deutsch anzeigen.
- Accessibility: dekorative Bilder ausblenden, Icon-only-Buttons mit Label (`Button("Text", systemImage:)` + `.labelStyle(.iconOnly)`).
- Swift-6-Concurrency-Warnungen/-Fehler nicht mit `@unchecked Sendable` übergehen; Ausnahme nur mit Kommentar
  (z. B. `nonisolated(unsafe)` für `AVCaptureSession` in `BarcodeScannerViewController`).

## Tests

- Framework: Swift Testing (`import Testing`, `@Test`, `#expect`).
- Neue Logik (Utilities, Services-Parsing, ViewModels) bekommt Unit Tests; SwiftData-Tests mit In-Memory-Container.
- Kamera-Scan lässt sich nur auf einem echten Gerät testen (Simulator zeigt „Kamera nicht verfügbar“; ISBN dort in die Suche tippen).

## Bekannte Einschränkungen / nächste Schritte

- Bundle-ID `de.kaimueller.buecher` ist ein Platzhalter und kein Signing-Team gesetzt.
- App-Icon ist noch leer; Cover werden nicht gecacht (nur `AsyncImage`).
- Die DNB liefert Suchtreffer ungeordnet; `DNBService.rank` sortiert lokal nach Wortübereinstimmung. Cover-Nutzungsbedingungen der DNB vor einem Release prüfen.
- Kein manuelles Anlegen/Bearbeiten von Büchern, keine Sortierung/Filter, keine Lesestatus/Notizen.
- Daten liegen nur lokal (SwiftData), kein iCloud-Sync.
