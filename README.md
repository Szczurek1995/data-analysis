# Data Analysis — analiza aktywności Strava

Krótka aplikacja webowa do pobierania i analizowania aktywności ze Strava, z opcją analizy wspomaganej AI (Google Gemini / OpenAI). Projekt oparty na Nuxt 4 i TypeScript.

## Najważniejsze informacje

- **Stack:** Nuxt 4, Vue 3, Pinia, Tailwind CSS, TypeScript
- **Integracje:** Strava API (OAuth), Google Gemini (opcjonalnie OpenAI)
- **Cel:** Przegląd, filtrowanie i analiza aktywności sportowych z konta Strava

## Wymagania

- Node.js >= 18
- npm lub yarn
- Konto Strava i zarejestrowana aplikacja (Client ID + Client Secret)
- Klucz API do Google Gemini (opcjonalnie OpenAI)

## Szybkie uruchomienie (development)

1. Zainstaluj zależności:

```bash
npm install
# lub
yarn install
```

2. Skopiuj przykładowy plik środowiskowy i uzupełnij wartości:

```bash
cp .env.example .env
```

3. Uruchom aplikację:

```bash
npm run dev
# lub
yarn dev
```

Domyślnie aplikacja działa pod: http://localhost:3000

## Zmienne środowiskowe

Uzupełnij `.env` w katalogu projektu:

Wymagane:

```
STRAVA_CLIENT_ID=your_strava_client_id
STRAVA_CLIENT_SECRET=your_strava_client_secret
```

AI (Google Gemini lub OpenAI):

```
GEMINI_API_KEY=your_gemini_api_key
```

Opcjonalne:

```
NUXT_PUBLIC_APP_URL=http://localhost:3000
```

Jak uzyskać klucze:

- Strava: https://www.strava.com/settings/api — utwórz aplikację, ustaw Callback Domain na `localhost` dla developmentu
- Google Gemini: https://makersuite.google.com/app/apikey

## Skrypty

- `npm run dev` — tryb developerski
- `npm run build` — budowanie aplikacji
- `npm run preview` — podgląd builda
- `npm run generate` — generowanie statycznej wersji

## Struktura repo (wybrane katalogi)

- `app/` — komponenty, widoki, composables
- `server/api/` — endpointy serwera (Strava, analiza)
- `utils/` — pomocnicze funkcje i typy
- `public/` — zasoby publiczne

Pełna struktura znajduje się w repozytorium.

## Funkcjonalności

- Logowanie przez Strava (OAuth)
- Przegląd listy aktywności: tabela, kalendarz, wykresy
- Filtrowanie po typie aktywności
- Analiza aktywności z użyciem AI (Google Gemini / OpenAI)
- Cache lokalny aktywności (localStorage)

## Debugowanie i najczęstsze problemy

- Problem z autoryzacją Strava: sprawdź `NUXT_PUBLIC_APP_URL` i Callback Domain w ustawieniach aplikacji Strava
- Brak kluczy API: upewnij się, że `.env` zawiera wymagane wartości
- Problemy z instalacją zależności: spróbuj usunąć `node_modules` i `package-lock.json`, a następnie ponownie `npm install`

## Licencja

Projekt jest prywatny.