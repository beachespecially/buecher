# Bücher

Web-App (PWA) zum Verwalten der eigenen Bücher und einer Wunschliste. Bücher werden per Titel, Autor oder ISBN
gesucht oder per Barcode-Scan (Kamera) hinzugefügt. Die Daten liegen pro Benutzer in Supabase (Postgres).

Monorepo:

| Ordner | Inhalt |
|---|---|
| [apps/web](apps/web) | Frontend (Vanilla TypeScript + Vite, PWA), Hosting über GitHub Pages |
| [supabase](supabase) | Datenbank-Migrationen (Schema + Row Level Security) und Supabase-CLI-Konfiguration |

## Einrichtung

### 1. Supabase-Projekt

1. Projekt auf [supabase.com](https://supabase.com) anlegen (Free Plan reicht).
2. Tabelle samt Sicherheitsregeln anlegen: Inhalt von
   [`supabase/migrations/20261216000000_create_books.sql`](supabase/migrations/20261216000000_create_books.sql)
   im SQL Editor ausführen (oder `npx supabase link` + `npx supabase db push`).
3. Unter *Authentication → Sign In / Providers → Email* die Registrierung nach dem Anlegen des eigenen Kontos
   deaktivieren („Allow new users to sign up“ aus), damit sich niemand sonst registrieren kann.
4. Unter *Authentication → URL Configuration* die Site URL auf die GitHub-Pages-URL setzen
   (`https://<user>.github.io/buecher/`), damit Bestätigungs-Mails dorthin verweisen.
5. Unter *Project Settings → API* die **Project URL** und den **publishable (anon) Key** notieren.
   Der `service_role`/secret Key wird **nie** im Frontend oder im Repo verwendet.

### 2. Lokal entwickeln

```sh
npm install
cp apps/web/.env.example apps/web/.env.local   # Werte aus Supabase eintragen
npm run dev
```

Weitere Befehle: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

### 3. Deployment (GitHub Pages)

1. Repository-Settings → *Pages* → Source: **GitHub Actions**.
2. Repository-Settings → *Secrets and variables → Actions* → Secrets anlegen:
   `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Push auf `main` startet [deploy.yml](.github/workflows/deploy.yml).

Der publishable Key landet bewusst im öffentlichen Frontend-Bundle. Den Datenschutz stellt Row Level Security in der
Datenbank sicher: Jeder Benutzer sieht und ändert nur seine eigenen Bücher.

Details zu Architektur und Konventionen: [AGENTS.md](AGENTS.md).