# Krok 6 — moduły i testy przeglądarkowe

Status: wykonany.

> Aktualizacja po refaktoryzacji struktury: poniższy opis dokumentuje stan z chwili wykonania kroku. Serwisy Firebase znajdują się teraz w `app/services/firebase/`, a historia i usuwanie analiz w `app/services/analysis/`. Usunięto pośredni reeksport `app/utils/types/types.ts`; wspólne typy domenowe są importowane bezpośrednio z `#shared/types/domain`.

## Co zrobiłem

Plugin Firestore jest cienkim adapterem tworzącym serwis. app/services/firestore-data.ts koordynuje dane, firebase-session.ts obsługuje inicjalizację i serializację logowania, firestore-writes.ts potwierdzanie zapisów i partie, analysis-history.ts historię analiz. Zachowałem ochronę przed opóźnionym logowaniem i zmianą konta.

Kontrakty domenowe, preferencje treningu i wartości dni/celów przeniosłem do shared/types/domain.ts. Poprzedni import typów pozostaje kompatybilnym re-eksportem. Serwer używa wspólnych wartości zamiast powielonych list.

Dodałem Playwright i cztery testy Chromium: synchronizacja z potwierdzonym zapisem i reloadem; odzyskanie szkicu po przeładowaniach i wyczyszczenie po zapisie; przestawianie dashboardu klawiaturą przy szerokości 390 px z kontrolą fokusu, przepełnienia i trwałości; doczytywanie historii 20/25.

Testy korzystają z prawdziwego SDK Firebase i lokalnych emulatorów demo, unikatowych kont i atrap granic OAuth/Strava. Nie czytają prywatnego .env ani nie wywołują prawdziwego Strava/Gemini. Sprzątają dane swoich kont. Odzyskiwanie szkicu rozpoczyna się od wpisu sessionStorage; awaria zapisu po wygenerowaniu jest osobno pokryta testami jednostkowymi. Dodano uruchomienie E2E w CI i ignorowanie artefaktów testów.

## Uruchomienie

Pierwszy raz: npx playwright install chromium. Następnie: npm run test:e2e. Porty emulatorów 8080 i 9099 oraz serwera 3100 muszą być wolne.

Konfiguracja serwera testowego oparta na oficjalnej dokumentacji: [Playwright — Web server](https://playwright.dev/docs/test-webserver).

## Weryfikacja

424 testy jednostkowe i 6 testów emulatorów zaliczone. Lint, typecheck i build zaliczone. Pełny przebieg Chromium: 4/4 zaliczone. Po rozszerzeniu asercji zaznaczania dodatkowy przebieg dwóch pasujących testów również przeszedł. Test synchronizacji czeka na potwierdzenie kursora przez odczyt bazy zamiast sprawdzać go jednorazowo przed zakończeniem asynchronicznej operacji. Pozostawiono zastane zmiany użytkownika w DashboardEditor.vue i custom-dashboard-ui.test.ts.
