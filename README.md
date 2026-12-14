# Lehrerkarten Builder

Webtool, mit dem ein kleines Team Sammelkarten von Lehrkräften gestaltet, als A4-Druckbogen exportiert und eine Booster-Verpackung dazu baut.

- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind, Supabase (Auth, Postgres, Storage)
- **Rendering und Export** laufen komplett im Browser (`html-to-image`, `jspdf`). Es gibt keine weiteren Drittdienste, auch die Schriften (Barlow, Barlow Condensed) werden lokal aus npm-Paketen ausgeliefert.
- **Deployment:** Docker + Caddy (automatisches HTTPS)

## Seiten

| Pfad | Zweck |
| --- | --- |
| `/login` | Anmeldung mit E-Mail und Passwort, keine Selbstregistrierung |
| `/builder` | Formular links, Live-Vorschau rechts, Autosave als lokaler Entwurf, explizites „Speichern“ |
| `/cards` | Kartenraster mit Suche, Fachfilter, Duplizieren, Löschen und Checkliste „Fehlt noch“ |
| `/sheets` | A4-Druckbögen mit Duplex-PDF, getrennten Vorder-/Rückseiten-PDFs, Druckerprofilen und Kalibrierung |
| `/pack` | Booster-Verpackung 70 × 100 mm, PNG und PDF |
| `/calculator` | Kosten pro Karte und Pack, Gewinn, Break-even, Standardwerte in `settings` |
| `/admin` | Nur Admins: Konten anlegen, Rollen ändern, Konten deaktivieren, Passwort zurücksetzen |

## Rollen

| Rolle | Rechte |
| --- | --- |
| `admin` | alles, inklusive Benutzerverwaltung |
| `editor` | Karten anlegen, **alle** Karten bearbeiten, nur **eigene** Karten löschen |
| `viewer` | nur lesen (Karten ansehen, Bögen exportieren) |

Durchgesetzt wird das per Row Level Security in der Datenbank, nicht nur in der Oberfläche. Ein Konto ohne Profilzeile oder mit `active = false` sieht nichts.

## Einrichtung

### 1. Supabase-Projekt

Das Schema liegt als Migrationen in `supabase/migrations/`:

1. `…_schema_and_rls.sql`: Tabellen `profiles`, `cards`, `packs`, `settings`, Hilfsfunktion `current_app_role()`, alle Policies
2. `…_storage_card_photos.sql`: privater Bucket `card-photos` (max. 2 MB, nur JPEG/PNG) samt Policies
3. `…_seed_settings.sql`: Standardwerte (Serie mit 30 Karten, Kalkulation)
4. `…_printer_profiles.sql`: Druckerprofile und RLS-Policies
5. `…_print_jobs.sql`: kurzlebige, eigentümergeschützte Druckaufträge für serverlose PDF-Erstellung
6. `…_storage_delete_privilege.sql`: SQL-Berechtigung zum Löschen von Fotos, weiter durch die Storage-RLS-Policy eingeschränkt
7. `…_shared_print_queue.sql`: gemeinsame, nur für Admins les- und änderbare Druckwarteschlange

Anwenden mit der Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push
```

Danach im Supabase-Dashboard unter **Authentication > Sign In / Providers**:

- **„Allow new users to sign up“ ausschalten.** Die App legt Konten nur über `/admin` an, und ohne Profilzeile hat ein Konto ohnehin keinen Zugriff. Abgeschaltet ist es trotzdem sauberer.
- E-Mail-Provider aktiv lassen, „Confirm email“ ist egal (Admin-Konten werden bereits bestätigt angelegt).

### 2. Umgebungsvariablen

```bash
cp .env.example .env
```

| Variable | Wo | Bedeutung |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + Server, **zur Build-Zeit** | Project URL (Settings > API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + Server, **zur Build-Zeit** | anon bzw. publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | nur Server | für `/admin` und `npm run create-admin`. Nie in den Browser, nie committen |
| `SITE_ADDRESS` | Caddy | öffentlicher Hostname, z. B. `karten.example.org` |

Die beiden `NEXT_PUBLIC_*`-Werte werden beim Build ins Browser-Bundle geschrieben. Nach einer Änderung muss das Image neu gebaut werden (`docker compose build`).

### 3. Ersten Admin anlegen

```bash
npm install
npm run create-admin -- du@example.org 'langes-passwort' 'Dein Name'
```

Weitere Konten legst du danach unter `/admin` an. Das Startpasswort wird einmalig angezeigt und kann dort jederzeit neu gesetzt werden.

### 4. Starten

Lokal:

```bash
npm run dev
```

Produktiv mit Docker und Caddy:

```bash
docker compose up -d --build
```

Caddy holt das Zertifikat für `SITE_ADDRESS` automatisch. Dafür müssen Port 80 und 443 des Servers erreichbar sein und der DNS-Eintrag auf den Server zeigen.

## Foto-Ablauf

Beim Hochladen öffnet sich ein Zuschnitt-Dialog (Ziehen und Zoomen). Das Bild wird im Browser auf höchstens 800 px verkleinert, als JPEG kodiert und erst dann hochgeladen. Der sichtbare Fotoausschnitt muss mindestens 650 × 355 px erreichen (300 dpi); zu stark vergrößerte oder zu kleine Bilder werden beim Zuschnitt und zusätzlich vor dem PDF-Export abgelehnt. Der Bucket ist privat, angezeigt wird über signierte URLs (1 Stunde gültig). Beim Ersetzen oder Löschen einer Karte wird die alte Datei entfernt.

## Export

- **Karte:** 630 × 880 px (10 px = 1 mm), der Einzelexport rendert mit Faktor 2.
- **Druckbogen:** A4-PDFs werden serverseitig mit Playwright bei exakt 210 × 297 mm und ohne Seitenränder erzeugt. Die gemeinsame mm-Geometrie liegt in `src/lib/printLayout.ts`: 3 × 3 Karten à 63 × 88 mm, standardmäßig 3 mm Beschnittabstand, zentriert. Schnittmarken liegen mindestens 5 mm vom Papierrand entfernt. Text bleibt Vektor, lokale Barlow-Schriften werden eingebettet; Kartenfotos müssen mindestens 300 dpi erreichen.
- **Duplexdruck:** Vorder- und Rückseite stehen abwechselnd im Duplex-PDF; zusätzlich lassen sich getrennte Vorder- und Rückseiten-PDFs für manuelles Wenden laden. Druckerprofile speichern Versatz, Skalierung, Wende-Kante und Beschnittabstand. Eine zweiseitige Kalibrierungsseite enthält neun Kreuze und ein mm-Lineal. Chromium für serverseitige PDFs ist im Deployment-Paket enthalten und wird erst beim ersten Export entpackt; der Build lädt keinen separaten Playwright-Browser herunter. Die interne Druckseite verwendet auf Vercel automatisch `VERCEL_URL`, lokal die eingehende App-Adresse; `PRINT_RENDER_ORIGIN` kann dies überschreiben. Auf Systemen mit bereits installiertem Chrome/Chromium wird dieser bevorzugt; abweichende Pfade lassen sich mit `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` setzen.
- **Druckwarteschlange:** Auf `/calculator` werden normale und Special-Karten pro Kartendesign gleichmäßig auf die erforderlichen Kopien verteilt. Admins können Einträge ändern, löschen oder erneut hinzufügen (auch dieselbe Karte als Normal und Special), die gemeinsame Warteschlange speichern und sie in `/sheets` übernehmen. Druckbögen werden mit bis zu neun Karten je Seite aufgeteilt.
- **Pack:** 70 × 100 mm bei 300 dpi (826 × 1181 px).

## Tests

RLS-Tests: `supabase/tests/rls.sql` führt Abfragen als `anon`, Admin, Editor, Viewer, deaktivierter Editor und Konto ohne Profil aus und vergleicht das Ergebnis mit den erwarteten Policies. Das Skript endet immer mit einer Exception, damit alle Testdaten zurückgerollt werden. Die Meldung ist der Report (`RLS TESTS PASSED: n/n`).

```bash
psql "$DATABASE_URL" -f supabase/tests/rls.sql
```

Typprüfung und Unit-Tests: `npm run typecheck` und `npm test`.

## Bekannte Grenzen

- Der Entwurf („Autosave“) liegt im `localStorage` des jeweiligen Browsers, nicht in der Datenbank. Er ist pro Gerät und geht verloren, wenn Website-Daten gelöscht werden.
- Der 2-MB-Limit und die JPEG/PNG-Beschränkung werden vom Bucket durchgesetzt. Die Oberfläche lädt ohnehin nur zugeschnittene JPEGs unter 800 px hoch.
