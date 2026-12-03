# Licznik sal – Moto Mikołajki 2026

Aplikacja do liczenia osób w salach. Osoby kontrolujące wybierają salę i klikają **+** / **−**,
wszystkie urządzenia w danej sali widzą tę samą liczbę na żywo. Administrator zarządza salami
(nazwa, limit, kolejność) i kontami.

**Stack:** Next.js 16 (Vercel) + Supabase (Postgres, Auth, Realtime). Bez tajnych kluczy po stronie serwera.

## Wdrożenie na Vercel

1. Vercel → **Add New → Project** → zaimportuj repozytorium `golabtomek/motomikolajki2026`.
2. Framework: Next.js (wykryje się sam). **Zmienne środowiskowe nie są wymagane** – adres projektu
   Supabase i klucz publiczny są w `src/lib/config.ts` (można je nadpisać przez
   `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
3. **Deploy.**
4. Wejdź na `https://<twoja-domena>/setup` i utwórz konto administratora. Ten ekran działa tylko,
   dopóki nie istnieje żaden administrator.
5. W panelu **Admin** dodaj sale i konta osób kontrolujących.

Funkcje serwera działają w regionie `dub1` (Dublin) – tym samym co baza Supabase (`eu-west-1`).

### Zalecane ustawienie w Supabase

Authentication → Sign In / Providers → wyłącz **Allow new users to sign up**. Konta zakłada tylko
admin w aplikacji (konto bez profilu i tak nic nie może zrobić, ale tak jest czyściej).

## Baza danych

Migracje są w `supabase/migrations/` (zostały już zastosowane w projekcie `lqvugomxzaqacjdkijzj`):

- `rooms` – sale; licznik zmienia się wyłącznie funkcją `click()` / `reset_room()` (atomowo,
  nie schodzi poniżej zera, ponowione kliknięcie z tym samym ID nie liczy się dwa razy),
- `profiles` – konta (`admin` / `controller`),
- `room_events` – historia kliknięć (widoczna dla admina),
- funkcje `admin_*` i `setup_first_admin` – zakładanie / usuwanie kont, zmiana haseł.

Konta logują się loginem; w Supabase Auth login jest zapisany jako techniczny e-mail
`login@motomikolajki.local` (żadne maile nie są wysyłane).

## Odporność na słaby internet

Kliknięcia trafiają do lokalnej kolejki (zapisywanej w pamięci przeglądarki) i są wysyłane po kolei.
Gdy brakuje sieci, aplikacja pokazuje „Brak sieci (n)” i ponawia wysyłkę – liczba na ekranie
uwzględnia już niewysłane kliknięcia. Ekran telefonu nie gaśnie, dopóki otwarty jest licznik sali.

## Lokalnie

```bash
npm install
npm run dev
```
