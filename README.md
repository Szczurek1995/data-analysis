# Data Analysis — analiza aktywności Strava

[Polski](README.md) · [English](README.en.md)

Lokalna aplikacja do pobierania i analizowania aktywności ze Strava, oparta na Nuxt 4 i TypeScript. Dane są przechowywane w Firestore, a plany treningowe generuje Google Gemini.

Interfejs, komunikaty i kalendarz są po angielsku. Analizy i plany treningowe Gemini pozostają po polsku. Dokumentacja README jest dostępna w dwóch wersjach językowych; szczegółowa instrukcja Firebase jest po angielsku.

## Najważniejsze informacje

- **Stack:** Nuxt 4, Vue 3, Pinia, Tailwind CSS, TypeScript.
- **Integracje:** Strava API (OAuth), Google Gemini, Firebase Authentication i Firestore.
- **Uruchomienie:** wyłącznie lokalnie, serwer nasłuchuje na `127.0.0.1`; Firestore przechowuje dane w chmurze.
- **Dane:** przeglądarka ma bezpośredni dostęp wyłącznie do danych swojego konta. `localStorage` służy do importu dawnej historii.

## Wymagania

- Node.js >= 24.12 i npm.
- Konto Strava i zarejestrowana aplikacja (Client ID + Client Secret).
- Klucz API Google Gemini do generowania analiz.
- Projekt Firebase z Authentication i Firestore albo lokalne emulatory.
- Java 21+ do uruchamiania emulatorów Firebase.

## Szybkie uruchomienie

1. Zainstaluj zależności:

   ```powershell
   npm install
   ```

2. Utwórz `.env`, jeżeli jeszcze nie istnieje, i uzupełnij jego wartości:

   ```powershell
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

3. Skonfiguruj Firebase i opublikuj reguły zgodnie z [FIREBASE.md](FIREBASE.md) lub uruchom emulatory opisane w tym pliku.

4. Uruchom aplikację:

   ```powershell
   npm run dev
   ```

5. Otwórz http://localhost:3000 i zaloguj się przez Strava.

Wersja produkcyjna na tym samym komputerze: `npm run build`, następnie `npm start`. Zachowaj `node_modules` obok buildu. Firebase Hosting ani Cloud Functions nie są potrzebne.

## Zmienne środowiskowe

Pełny szablon znajduje się w [.env.example](.env.example).

- `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` — prywatne poświadczenia Strava.
- `GEMINI_API_KEY` — prywatny klucz Gemini.
- `NUXT_PUBLIC_APP_URL=http://localhost:3000` — adres aplikacji i callbacku OAuth.
- `NITRO_HOST=127.0.0.1`, `NITRO_PORT=3000` — lokalny adres serwera.
- `NUXT_PUBLIC_FIREBASE_API_KEY`, `NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NUXT_PUBLIC_FIREBASE_PROJECT_ID`, `NUXT_PUBLIC_FIREBASE_APP_ID` — publiczna konfiguracja Firebase Web.
- `NUXT_PUBLIC_FIREBASE_USE_EMULATORS` — `false` dla chmury, `true` dla emulatorów.
- `NUXT_FIREBASE_SERVICE_ACCOUNT_PATH` — ścieżka do prywatnego JSON konta serwisowego poza repozytorium; nie jest potrzebny w emulatorach.

Poświadczenia Strava uzyskasz w [ustawieniach API Strava](https://www.strava.com/settings/api). Dla lokalnej aplikacji ustaw Callback Domain na `localhost`. Klucz Gemini skonfiguruj w Google AI Studio.

Nie umieszczaj `.env` ani klucza konta serwisowego w repozytorium i nie wysyłaj ich do przeglądarki.

## Skrypty

- `npm run dev` — tryb developerski.
- `npm run build` — build aplikacji.
- `npm start` — lokalny serwer produkcyjny z konfiguracją `.env`.
- `npm run preview` — podgląd buildu.
- `npm test` — testy jednostkowe.
- `npm run typecheck` — kontrola typów.
- `npm run lint` — lint projektu.
- `npm run emulators` — emulatory Authentication i Firestore.
- `npm run test:emulators` — testy integracyjne z emulatorami.

Aplikacja wymaga serwera Nuxt do OAuth i analizy Gemini; sama wersja statyczna nie zastępuje tego serwera.

## Funkcjonalności

- Widok Charts: dystans i czas treningów oraz udział typów aktywności, z zakresami 4/12/52 tygodni lub całą historią i dostępnymi tabelami danych.

- Logowanie przez Strava oraz osobne wylogowanie i odłączenie konta.
- Tabela aktywności z filtrowaniem, paginacją i wyborem 20/50/75/100 rekordów na stronę.
- Wspólne filtry sportu i okresu obok tabów Table, Charts i Custom; zmiana widoku zachowuje wybrany zakres. Wszystkie bloki korzystają z tych filtrów. Calendar pozostaje niezależny i pokazuje wszystkie sporty oraz pełną historię. Reset filtrów jest oddzielny od resetu kolumn i układu.
- Jedna lista zapisanych filtrów i skrótów dla Table, Charts i Custom. Presety zapisują sport i okres, opcjonalnie także kolumny i rozmiar strony tabeli lub układ wykresów; starsze presety są przenoszone automatycznie.
- Widok kalendarza i podsumowania tygodniowych dystansów.
- Synchronizacja wszystkich stron nowych aktywności i odświeżanie wybranej liczby starszych rekordów bez duplikatów.
- Polskie analizy i plany treningowe Gemini, z sanitizacją HTML.
- Trwała historia aktywności i analiz w Firestore oraz ponawialny import dawnej historii `localStorage`.
- Niezapisana analiza jest odzyskiwana po zmianie strony lub odświeżeniu w tej samej karcie dzięki kopii `sessionStorage` przypisanej do konta. Kopia znika po potwierdzonym zapisie lub wylogowaniu; zamknięcie karty kończy tę sesję przeglądarki.

## Struktura repozytorium

- `app/` — komponenty, widoki i composables.
- `app/utils/` — funkcje pomocnicze, typy i stan Pinia.
- `server/api/` — endpointy Strava, Firebase i Gemini.
- `server/utils/` — uwierzytelnianie, stronicowanie i limit analiz.
- `tests/` — testy jednostkowe i integracyjne.
- `public/` — zasoby publiczne.
- `FIREBASE.md` — konfiguracja chmury, emulatorów i model danych.

## Najczęstsze problemy

- **Autoryzacja Strava:** sprawdź `NUXT_PUBLIC_APP_URL`, Callback Domain oraz konto użyte do logowania.
- **Limit sportowców:** sprawdź ustawienia API Strava. Wylogowanie lokalne nie cofa autoryzacji; służy do tego **Disconnect Strava account**.
- **Firebase:** sprawdź konfigurację `.env`, poświadczenia serwera i wdrożenie reguł. Nie otwieraj bazy dla wszystkich.
- **Błąd zapisu:** ponów operację. Data synchronizacji przesuwa się dopiero po potwierdzonym zapisie.
- **Błąd instalacji:** sprawdź wersję Node.js i komunikat npm; nie usuwaj istniejącego `.env` ani kopii lokalnych danych.

## Licencja

Projekt jest prywatny.

## Wdrożone usprawnienia

Synchronizacja odświeża również 30 dni przed ostatnią zapisaną aktywnością; starsze zmiany wymagają ręcznego odświeżenia historii. Historia analiz ładuje się po 20 wpisów, a zaznaczanie zbiorcze obejmuje wyłącznie wczytane analizy. Aktywności nadal są pobierane w całości dla kompletnych podsumowań. Wywołania AI mają timeout 60 sekund; limit prób zwraca czas ponowienia i nadal obejmuje awarie dostawcy.

Testy przeglądarkowe: zainstaluj Chromium poleceniem `npx playwright install chromium`, potem uruchom `npm run test:e2e`. Testy używają lokalnych emulatorów demo i portu 3100 z konfiguracją `tests/e2e/fixture.env`, bez prywatnego .env.

Plan i osobne raporty wykonania: [docs/improvements/PLAN.md](docs/improvements/PLAN.md).
