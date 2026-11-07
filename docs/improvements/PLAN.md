# Plan usprawnień projektu

## Decyzje produktowe

- Eksport CSV jest trwale poza zakresem produktu, również w przyszłości.
- Wdrożono własne zakresy dat, lokalne wyszukiwanie aktywności i kopiowanie treningów/tygodnia. Raport: [12-activity-tools.md](12-activity-tools.md).

Uzupełnienie po komentarzu do tabeli: [07-progress-column.md](07-progress-column.md) — Progress dla wszystkich konkretnych typów aktywności, z możliwością ukrycia i zapamiętywaniem wyboru.

Data rozpoczęcia: 2026-10-21. Zakres zatwierdzony: wszystkie sześć obszarów przeglądu.

## Założenia

- Zachować lokalny charakter aplikacji, obecny wygląd i istniejące dane.
- Zachować zastane zmiany w DashboardEditor.vue i custom-dashboard-ui.test.ts.
- Wykorzystywać wspólne komponenty i logikę; zachować interfejs useFirestoreData.
- Nie usuwać danych ani wdrażać reguł do chmurowego Firebase.
- Dokumentować wykonane zmiany i faktyczne wyniki testów w osobnych raportach.

## Kroki i kryteria odbioru

1. **Postęp tygodniowy** — porównywać ten sam sport z poprzednim tygodniem kalendarzowym; brak podstawy i brak zmiany pokazywać neutralnie. Testy: mieszane sporty, różne type/sport_type, luka tygodniowa i granica roku. Raport: [01-weekly-progress.md](01-weekly-progress.md).
2. **Odporność Gemini** — jawny limit czasu, czytelna obsługa pustej odpowiedzi i timeoutu; czas ponowienia przy limicie prób, bez osłabiania ochrony. Testy: wiszące żądanie, błąd dostawcy, pusta odpowiedź i limit. Raport: [02-analysis-resilience.md](02-analysis-resilience.md).
3. **Synchronizacja Strava** — pobierać ponownie nakładający się okres 30 dni przed kursorem, zachować ręczne odświeżanie historii i przesuwanie kursora wyłącznie po zapisie. Testy: zaległy trening, deduplikacja, pierwsza synchronizacja i błąd kolejnej strony. Raport: [03-strava-sync.md](03-strava-sync.md).
4. **Agregacje dashboardu** — współdzielić obliczenia dla identycznych filtrów w obrębie dashboardu; unieważniać je po zmianie danych, filtrów i dnia. Testy: wspólne filtry, niezależne filtry i aktualizacja danych. Raport: [04-dashboard-performance.md](04-dashboard-performance.md).
5. **Historia Firestore** — stronicować analizy z możliwością doczytania starszych; zachować pełny zakres aktywności potrzebny do wykresów. Testy: kolejne strony, brak duplikatów, zapis/usunięcie analizy i zmiana konta podczas odczytu. Raport: [05-analysis-pagination.md](05-analysis-pagination.md).
6. **Moduły i testy przeglądarkowe** — oddzielić serwis danych od pluginu, wydzielić logikę sesji/zapisów i wspólne kontrakty; dodać testy przeglądarkowe synchronizacji, odzyskania szkicu oraz dashboardu na małym ekranie i z klawiatury. Testy mają korzystać z lokalnych emulatorów i atrap usług zewnętrznych. Raport: [06-modules-and-browser-tests.md](06-modules-and-browser-tests.md).

## Weryfikacja końcowa

Uruchomić testy jednostkowe, lint, kontrolę typów, build oraz testy emulatorów i przeglądarkowe, jeśli lokalne narzędzia pozwalają je uruchomić. Każde ograniczenie odnotować w raporcie. Stan bazowy: 410 testów zaliczonych; lint, typecheck i build poprawne, ostrzeżenia sourcemap Tailwind.

## Wynik wykonania

Wszystkie sześć kroków wykonano. Szczegóły zmian, kompromisy i scenariusze są w osobnych raportach powyżej.

- 424/424 testy jednostkowe (38 plików).
- 6/6 testów lokalnych emulatorów Firebase.
- 4/4 testy Chromium; dodatkowo zaliczono dwa testy wybrane po rozszerzeniu asercji zaznaczania.
- Lint, typecheck, build i git diff --check zaliczone.
- Build nadal emituje wcześniejsze ostrzeżenia map źródeł Tailwind.
- Nie wykonywano połączeń do prawdziwego Strava/Gemini ani wdrożenia do chmurowego Firebase.

## Wspólne filtry Activities

Zatwierdzony plan i raport: [08-shared-activity-filters.md](08-shared-activity-filters.md).

## Wspólne zapisane filtry

Rozszerzenie o jedną listę presetów dla Table, Charts i Custom: [09-global-saved-filters.md](09-global-saved-filters.md).

## Postępy biegowe i realizacja planu

Porównania okresów, cele, edytowalne plany w kalendarzu, powiązania ze Strava i analizy realizacji Gemini: [10-running-training.md](10-running-training.md).

## Dzienne porównania okresów

Wykres A/B i podgląd źródłowych aktywności we wspólnym bloku Charts i Custom: [13-period-comparison.md](13-period-comparison.md).

## Historia realizacji planu

Tygodniowy wykres statusów, cały plan względem powiązanych aktywności i edytowalne szczegóły w Charts i Custom: [14-training-plan-history.md](14-training-plan-history.md).
