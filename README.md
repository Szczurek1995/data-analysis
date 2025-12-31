# Data Analysis - Analiza aktywności Strava

Aplikacja webowa do analizy aktywności sportowych z Strava z wykorzystaniem sztucznej inteligencji (Google Gemini API). Projekt umożliwia pobieranie, przeglądanie i analizowanie aktywności sportowych z konta Strava.

## 🚀 Technologie

- **Nuxt 4** - Framework Vue.js
- **Vue 3** - Framework frontendowy
- **Pinia** - State management
- **Tailwind CSS** - Stylizacja
- **TypeScript** - Typowanie
- **Google Gemini API** - Analiza aktywności AI
- **Strava API** - Integracja z platformą Strava

## 📋 Wymagania

- Node.js 18+ 
- npm lub yarn
- Konto Strava z utworzoną aplikacją
- Klucz API Google Gemini

## 🔧 Instalacja

1. **Sklonuj repozytorium** (lub pobierz projekt)
   ```bash
   git clone <url-repozytorium>
   cd data-analysis
   ```

2. **Zainstaluj zależności**
   ```bash
   npm install
   # lub
   yarn install
   ```

3. **Skonfiguruj zmienne środowiskowe**
   
   Utwórz plik `.env` w katalogu głównym projektu:
   ```bash
   cp .env.example .env
   # lub utwórz plik .env ręcznie
   ```

## 🔐 Zmienne środowiskowe

Utwórz plik `.env` w głównym katalogu projektu z następującymi zmiennymi:

### Wymagane zmienne

```env
# Strava API - Client ID
STRAVA_CLIENT_ID=twoj_strava_client_id

# Strava API - Client Secret
STRAVA_CLIENT_SECRET=twoj_strava_client_secret

# Google Gemini API Key
GEMINI_API_KEY=twoj_gemini_api_key
```

### Opcjonalne zmienne

```env
# URL aplikacji (domyślnie: http://localhost:3000)
NUXT_PUBLIC_APP_URL=http://localhost:3000

# OpenAI API Key (alternatywa dla Gemini)
OPENAI_API_KEY=twoj_openai_api_key
```

### Jak uzyskać klucze API?

#### Strava API
1. Przejdź na https://www.strava.com/settings/api
2. Utwórz nową aplikację
3. Ustaw **Callback Domain**: `localhost` (dla developmentu)
4. Skopiuj **Client ID** i **Client Secret**

#### Google Gemini API
1. Przejdź na https://makersuite.google.com/app/apikey
2. Utwórz nowy klucz API
3. Skopiuj klucz do zmiennej `GEMINI_API_KEY`

#### NUXT_PUBLIC_APP_URL
- Dla lokalnego developmentu: `http://localhost:3000`
- Dla produkcji: ustaw URL swojej domeny (np. `https://twoja-domena.com`)

## 🏃 Uruchomienie projektu

### Tryb deweloperski

```bash
npm run dev
# lub
yarn dev
```

Aplikacja będzie dostępna pod adresem: **http://localhost:3000**

### Build produkcyjny

```bash
# Budowanie
npm run build

# Podgląd builda
npm run preview
```

### Generowanie statyczne

```bash
npm run generate
```

## 📁 Struktura projektu

```
data-analysis/
├── app/
│   ├── components/        # Komponenty Vue
│   │   ├── Activities*    # Komponenty aktywności
│   │   └── ui/            # Komponenty UI (shadcn-vue)
│   ├── composables/       # Composables Vue
│   ├── layouts/           # Layouty
│   ├── pages/             # Strony (routing)
│   ├── utils/             # Narzędzia i typy
│   └── assets/            # Zasoby statyczne
├── server/
│   └── api/               # API endpoints
│       ├── strava/        # Strava API endpoints
│       └── analyze.post.ts # Analiza AI
├── public/                # Pliki publiczne
├── nuxt.config.ts         # Konfiguracja Nuxt
└── package.json           # Zależności
```

## 🎯 Funkcjonalności

- 🔐 **Autoryzacja Strava** - Logowanie przez OAuth
- 📊 **Przeglądanie aktywności** - Tabela, kalendarz, wykresy
- 🔍 **Filtrowanie aktywności** - Po typie aktywności
- 🤖 **Analiza AI** - Analiza aktywności z wykorzystaniem Google Gemini
- 💾 **Cache lokalny** - Zapis aktywności w localStorage

## 📝 Skrypty dostępne

- `npm run dev` - Uruchomienie serwera deweloperskiego
- `npm run build` - Budowanie aplikacji produkcyjnej
- `npm run generate` - Generowanie statycznej wersji
- `npm run preview` - Podgląd zbudowanej aplikacji
- `npm run postinstall` - Przygotowanie projektu (nuxt prepare)

## 🔍 Rozwiązywanie problemów

### Problem z autoryzacją Strava
- Upewnij się, że **Callback Domain** w ustawieniach aplikacji Strava jest ustawione na `localhost`
- Sprawdź czy `NUXT_PUBLIC_APP_URL` w `.env` jest ustawione na `http://localhost:3000`

### Brak klucza API
- Sprawdź czy wszystkie wymagane zmienne środowiskowe są ustawione w pliku `.env`
- Upewnij się, że plik `.env` znajduje się w głównym katalogu projektu

### Błędy podczas instalacji
```bash
# Wyczyść cache i zainstaluj ponownie
rm -rf node_modules package-lock.json
npm install
```

## 📄 Licencja

Ten projekt jest prywatny.