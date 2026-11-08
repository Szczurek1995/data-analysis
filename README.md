# Data Analysis — analiza aktywności Strava

[Polski](README.md) · [English](README.en.md)

Lokalna aplikacja do pobierania i analizowania aktywności ze Strava, oparta na Nuxt 4 i TypeScript. Dane są przechowywane w Firestore, a plany treningowe generuje wybrany model Gemini lub OpenAI.

Interfejs, komunikaty i kalendarz są po angielsku. Analizy i plany treningowe AI pozostają po polsku. Dokumentacja README jest dostępna w dwóch wersjach językowych; szczegółowa instrukcja Firebase jest po angielsku.

## Najważniejsze informacje

- **Stack:** Nuxt 4, Vue 3, Pinia, Tailwind CSS, TypeScript.
- **Integracje:** Strava API (OAuth), Gemini / OpenAI API, Firebase Authentication i Firestore.
- **Uruchomienie:** wyłącznie lokalnie, serwer nasłuchuje na `127.0.0.1`; Firestore przechowuje dane w chmurze.
- **Dane:** przeglądarka ma bezpośredni dostęp wyłącznie do danych swojego konta. `localStorage` służy do importu dawnej historii.

## Wymagania

- Node.js >= 24.12 i npm.
- Konto Strava i zarejestrowana aplikacja (Client ID + Client Secret).
- Co najmniej jeden klucz API: Google Gemini lub OpenAI, z dostępem i limitem na generowanie analiz.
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
- `GEMINI_API_KEY` — prywatny klucz Gemini (opcjonalny, jeżeli korzystasz wyłącznie z OpenAI).
- `OPENAI_API_KEY` — prywatny klucz OpenAI API (opcjonalny, jeżeli korzystasz wyłącznie z Gemini).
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

Zasady budowania formularzy i wspólnych komponentów: [spójność interfejsu](docs/ui-components.md). ESLint blokuje lokalne wersje pól oraz nadpisywanie ich wyglądu i odstępu `gap-2`.

Aplikacja wymaga serwera Nuxt do OAuth i analiz AI; sama wersja statyczna nie zastępuje tego serwera.

## Wybór dostawcy AI i modelu

W **Settings → AI** wybierz **AI provider** (Gemini lub OpenAI), a następnie **Model**. Okno **Generate analysis** korzysta z zapisanego ustawienia i zawiera link do jego zmiany. Lista pochodzi z katalogu dostawcy dla klucza skonfigurowanego na serwerze i jest ograniczona do obsługiwanych modeli tekstowych. Katalog jest przechowywany w pamięci serwera przez pięć minut; odświeżenie listy może korzystać z tego cache. Widoczność modelu nie potwierdza dostępnego budżetu ani limitu generowania.

Ostatni dostawca i model każdego dostawcy są zapisywane w preferencjach konta. Domyślny model to `gemini-2.5-flash`, jeżeli jest dostępny. Po pierwszym przełączeniu na OpenAI lub usunięciu zapisanego modelu trzeba wybrać model. Każda nowa analiza pokazuje dostawcę i model zwrócony przez backend; starsze wpisy nie wymagają migracji.

Klucze dodaj w lokalnym `.env` i uruchom ponownie serwer. Pozostają prywatne; aplikacja nie zapisuje ich w Firestore ani w przeglądarce. Wywołania OpenAI wymagają rozliczeń API, niezależnych od abonamentu ChatGPT Plus. Błąd dostawcy nie uruchamia innego modelu ani ponownego generowania. **Retry save** zapisuje już wygenerowany wynik.

Wybór modeli nie wdraża Strava MCP ani zmian retencji. Ograniczenia wykorzystania danych Strava przez AI wymagają osobnego rozwiązania przed korzystaniem z rzeczywistych danych; testy tej integracji używają mocków i danych syntetycznych.

## Funkcjonalności

- **Training plan history** w Charts i Custom: dodaj blok przez Customize view / Edit dashboard. Tygodniowy wykres pokazuje wykonane, pominięte, wymagające sprawdzenia i zaplanowane treningi, a View data otwiera tabelę tygodni ze szczegółami i dostępem do edytora treningu. Historia korzysta ze wspólnych filtrów do dzisiaj oraz opcjonalnego sportu bloku. Cały plan jest porównywany z powiązanymi aktywnościami, także wykonanymi w innym terminie; braki danych są oznaczone, a dystanse różnych sportów pozostają oddzielne. Zmiana lub usunięcie wpisu aktualizuje także historię. Szczegóły: [historia realizacji planu](docs/improvements/14-training-plan-history.md).

- Własny zakres dat we wspólnych filtrach Table, Charts i Custom, zapamiętywany także w presetach. Każda tabela ma niezależne wyszukiwanie nazw bez rozróżniania wielkości liter i diakrytyki.
- Kopiowanie zapisanego treningu lub tygodnia planu z podglądem i wyborem wpisów. Kopie mają czysty stan wykonania; istniejące treningi na docelowych datach pozostają zachowane. Szczegóły: [zakresy i narzędzia aktywności](docs/improvements/12-activity-tools.md).

- Porównania biegowe dwóch zakresów dat w Charts: dystans, czas ruchu, liczba biegów, przewyższenie i średni dystans. Skróty obejmują pełne miesiące i czterotygodniowe okresy; porównania mają własne daty niezależne od filtrów aktywności.
- Blok Period comparison w Charts i Custom pokazuje także dzienny wykres A/B czasu, liczby aktywności lub dystansu dla wybranego sportu. Dni są wyrównane od początku okresów, podpowiedzi zawierają rzeczywiste daty, a krótsza seria kończy się bez dopisywania zer. View data udostępnia wartości dzienne, a View activities otwiera tabelę źródłowych aktywności z zakładkami A/B. Różne długości okresów są oznaczone; ustawienia porównania nie są zapisywane w presetach.
- Powtarzalne cele tygodniowe i miesięczne biegania: dystans, czas lub liczba treningów. Dostępne w Charts i jako blok Running goals w Custom. Cele uwzględniają wszystkie biegi w aktualnym tygodniu lub miesiącu.
- Planowane biegi w istniejącym kalendarzu, również bez pobranych aktywności: dodawanie, zmiana dat i parametrów, usuwanie, notatki i odczuwany wysiłek 1–10.
- Planowane biegi mają osobne etykiety, które można przeciągać na dziś lub przyszłe dni, także na wcześniejszą datę niż obecnie zaplanowana. Daty sprzed dzisiaj są zablokowane. Alt + lewo/prawo przesuwa o dzień, Alt + góra/dół o tydzień. Ukończone treningi mają zielone obramowanie i blokadę przesuwania; szczegóły nadal można otwierać.
- Ręcznie zatwierdzane powiązania planu z aktywnościami Strava, sugestie z tego samego dnia i możliwość wybrania biegu z innej daty. Jeden bieg może realizować jeden trening; miniony trening bez przypisania wymaga sprawdzenia, zamiast automatycznie stawać się pominiętym.
- Podsumowanie realizacji bieżącego tygodnia oraz wykresy tempa i tętna w Charts. Tempo wynika z łącznego czasu ruchu i dystansu prawidłowych biegów; tętno jest ważone czasem ruchu, z pominięciem braków.
- Wybrany model AI analizuje biegi oraz zapisany plan, wykonanie, notatki i wysiłek z wybranego okresu, a następnie proponuje treningi na kolejny tydzień kalendarzowy. Dla celu Race preparation okres kończy się najpóźniej w dniu zawodów: data trafia do modelu w formacie ISO, a daty propozycji i tabeli są sprawdzane przed zwróceniem wyniku. Starsze propozycje po terminie zawodów wymagają poprawienia lub odrzucenia przed dodaniem do kalendarza. Propozycję można edytować i zatwierdzić przed dodaniem do kalendarza. Wcześniejsze analizy tekstowe pozostają dostępne.

Nowe kolekcje treningowe wymagają opublikowania zaktualizowanych `firestore.rules` zgodnie z [FIREBASE.md](FIREBASE.md). Nie jest potrzebna migracja istniejących danych. Szczegóły: [plan i realizacja treningów](docs/improvements/10-running-training.md).

- Widok Charts: dystans i czas treningów oraz udział typów aktywności, z zakresami 4/12/52 tygodni lub całą historią i dostępnymi tabelami danych.
- Charts i Custom korzystają ze wspólnej siatki bloków i nagłówków z przeciąganiem, obsługą klawiatury oraz zmianą szerokości. Porównania biegowe, cele i tempo/tętno są również blokami: można je przenosić, dodawać i usuwać w edytorze. Starsze układy zachowują ustawienia i otrzymują dotychczasowe sekcje biegowe jako trzy bloki na końcu; kolejne usunięcie bloku jest zapamiętywane.

- Logowanie przez Strava oraz osobne wylogowanie i odłączenie konta.
- Tabela aktywności z filtrowaniem, paginacją i wyborem 20/50/75/100 rekordów na stronę.
- Wspólne filtry sportu i okresu obok tabów Table, Charts i Custom; zmiana widoku zachowuje wybrany zakres. Bloki aktywności i trendów korzystają z tych filtrów; cele i porównania zachowują opisane wyżej własne zakresy. Calendar pozostaje niezależny i pokazuje wszystkie sporty oraz pełną historię. Reset filtrów jest oddzielny od resetu kolumn i układu.
- Jedna lista zapisanych filtrów i skrótów dla Table, Charts i Custom. Presety zapisują sport i okres, opcjonalnie także kolumny i rozmiar strony tabeli lub układ wykresów; starsze presety są przenoszone automatycznie.
- Widok kalendarza i podsumowania tygodniowych dystansów.
- Synchronizacja wszystkich stron nowych aktywności i odświeżanie wybranej liczby starszych rekordów bez duplikatów.
- Polskie analizy i plany treningowe AI, z sanitizacją HTML.
- Usuwanie pojedynczych lub zaznaczonych analiz wymaga potwierdzenia z podglądem liczby powiązanych treningów. Opcjonalnie można usunąć również ich wpisy w kalendarzu, notatki i powiązania; aktywności Strava i treningi spoza zaznaczonych analiz pozostają zachowane.
- Trwała historia aktywności i analiz w Firestore oraz ponawialny import dawnej historii `localStorage`.
- Niezapisana analiza jest odzyskiwana po zmianie strony lub odświeżeniu w tej samej karcie dzięki kopii `sessionStorage` przypisanej do konta. Kopia znika po potwierdzonym zapisie lub wylogowaniu; zamknięcie karty kończy tę sesję przeglądarki.

## Struktura repozytorium

- `app/` — komponenty, widoki i composables.
- `app/components/` — komponenty pogrupowane według modułów; wspólne elementy w `shared/`, podstawowe kontrolki w `ui/`.
- `app/utils/` — logika domenowa w `activities/`, `analysis/`, `dashboard/`, `preferences/` i `training/`; obsługa sesji w `auth/`, sanitizacja w `security/`, wspólne formatowanie i serializacja w osobnych plikach.
- `app/stores/` — stan Pinia.
- `app/types/` — typy interfejsu, np. formularza analizy.
- `app/services/` — usługi w `firebase/` (sesja, synchronizacja, zapis i migracja), `analysis/` (historia i usuwanie analiz) oraz `training/` (dane treningowe).
- `shared/` — typy i logika używane przez frontend i backend; wspólne typy domenowe importuj bezpośrednio z `#shared/types/domain`.
- `server/api/` — endpointy Strava, Firebase i AI.
- `server/utils/` — uwierzytelnianie, stronicowanie i limit analiz.
- `tests/` — testy według warstw: `components/`, `composables/`, `services/`, `utils/`, `server/`, `firebase/` i `e2e/`; większe grupy są podzielone domenowo.
- `public/` — zasoby publiczne.
- `FIREBASE.md` — konfiguracja chmury, emulatorów i model danych.

## Najczęstsze problemy

- **Autoryzacja Strava:** sprawdź `NUXT_PUBLIC_APP_URL`, Callback Domain oraz konto użyte do logowania. `localhost` i `127.0.0.1` mają osobne ciasteczka. Rozpoczęcie OAuth na innym hoście przekierowuje najpierw na adres z `NUXT_PUBLIC_APP_URL`, zanim zostanie zapisany stan logowania. Po błędzie `Invalid OAuth state` rozpocznij logowanie ponownie; nie odświeżaj starego callbacku.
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

## Logi prób generowania analiz

Podstrona Analysis → **Analysis logs** (`/analysis/logs`), dostępna w menu obok listy analiz (`/analysis`), rejestruje nowe próby generowania, także błędy i timeouty dostawców. Listę można filtrować po dacie, statusie, dostawcy i dokładnym identyfikatorze wybranego modelu. Każdy wpis otwiera osobną podstronę szczegółów z powrotem do listy. Filtry i wybrana próba są zapisywane w adresie strony. Szczegóły pokazują opcje, identyfikatory aktywności, etapy wykonania, bezpieczne kategorie błędów, modele oraz porównanie opcji z próbą źródłową.

**Retry analysis** otwiera obecny formularz z pierwotnymi opcjami i listą aktywności. Korzysta z aktualnego modelu w Settings, bieżących danych aktywności i odświeżonego kontekstu planowania. Nowe aktywności nie są automatycznie dodawane; brakujące wybrane aktywności wymagają sprawdzenia listy. Nieaktualny termin zawodów wymaga poprawienia. Każde ponowienie tworzy osobny powiązany wpis. Gotowy niezapisany wynik należy zapisać przez **Retry save**, bez ponownego generowania.

Logi zapisuje backend; interfejs nie pozwala ich edytować ani usuwać. Usunięcie analizy pozostawia jej log. Zapis obejmuje opcje i identyfikatory aktywności, bez promptów, surowych odpowiedzi dostawców, kluczy i kopii metryk aktywności. Sukces generowania i potwierdzenie zapisu wyniku mają oddzielne oznaczenia. Próba bez końcowego statusu po pięciu minutach pokazuje **Result unknown**, a nie potwierdzony timeout dostawcy. Starsze analizy nie otrzymują sztucznych wpisów.

Przed użyciem filtrów na bazie w chmurze wdróż aktualne `firestore.rules` i `firestore.indexes.json` zgodnie z istniejącą instrukcją Firebase. Migracja dokumentów nie jest potrzebna. Brak możliwości utworzenia logu zatrzymuje operację przed wywołaniem modelu; późniejsza awaria zapisu metadanych nie usuwa wygenerowanego wyniku.

## Podstrony ustawień

Menu Settings prowadzi do Personalization (`/settings/personalization`), AI (`/settings/ai`) i Configuration (`/settings/configuration`). Przejścia między nimi zachowują niezapisany formularz personalizacji; ustawienia AI zapisują się automatycznie.
