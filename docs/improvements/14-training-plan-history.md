# Historia realizacji planu treningowego

## Zachowanie

Blok **Training plan history** jest dostępny w edytorach Charts i Custom, domyślnie na pełną szerokość. Korzysta z istniejącej siatki, nagłówka i kontrolek, zapisu układu oraz presetów. Nie jest automatycznie dodawany do istniejących ani domyślnych układów.

Zakres dat jest wspólny z Activities, a sport pochodzi z filtra lub ustawienia bloku. Historia kończy się dzisiaj. Tygodnie zawsze zaczynają się w poniedziałek, także przy All history; skrajne niepełne tygodnie są oznaczone. All history zaczyna się od pierwszego pasującego wpisu planu. W ograniczonych zakresach widoczne są również puste tygodnie.

Skumulowane słupki pokazują Completed, Skipped, Needs review i Planned. Tabela View data przedstawia te same liczby oraz procent ukończonych; brak planu nie daje pozornego 0% realizacji. View workouts otwiera szczegóły tygodnia, a Review workout używa dotychczasowego edytora. Lista szczegółów jest stronicowana po 20 wpisów. Edycja, usunięcie i zmiana powiązania aktualizują historię na żywo. Dialogi zamykają się po zmianie konta, filtrów lub utracie gotowości danych treningowych.

## Obliczenia

Wspólne `executionInRange` rozwiązuje powiązania z pełnej historii Strava i filtruje wpisy według dat planu. `weeklyExecution` korzysta z tej logiki, zachowując dotychczasowy kontrakt i porównania tylko ukończonych treningów z celami w kalendarzu.

Nowa historia porównuje **cały plan**, w tym pominięte i nierozliczone treningi. Dla każdej metryki sumowane są cele tych wpisów, które mają zadany dystans lub czas. Wykonanie pochodzi z powiązanych aktywności tego samego sportu, wyłącznie dla wpisów z celem danej metryki. Data aktywności nie zmienia przypisania do tygodnia planu. Niepowiązane aktywności nie zwiększają wykonania. Czas używa wspólnego przelicznika moving time z dotychczasowym fallbackiem do elapsed time.

Brak celu lub wartości rzeczywistej daje brak wartości, a nie zero. Przy częściowych danych pokazywana jest suma dostępnych wartości wraz z liczbą wpisów bez celu, braków metryk ukończonych aktywności i treningów nieukończonych. Prawidłowe zero pozostaje zerem. Dystanse są rozdzielone według sportu i wspólnych jednostek; czas i liczby treningów można sumować.

To widok aktualnie zapisanych danych, bez zamykania tygodni lub archiwalnych wersji planu. Zmiany dawnych wpisów wpływają na wyniki historyczne. Nie dodano endpointów, kolekcji, reguł Firestore, migracji ani wywołań AI.

## Weryfikacja

Weryfikacja wykonana 2026-11-07:

- `npm test`: **566/566 testów**, 65 plików. Nowe testy obejmują obliczenia, braki danych, mieszane sporty, dawne wpisy bez sportu, puste tygodnie, własne zakresy, DST, granicę roku, zgodność podsumowania kalendarza, reaktywność i stany komponentu oraz zapis układów i presetów.
- `npm run typecheck`, `npm run lint`, `npm run build` i `git diff --check`: zaliczone.
- `npm run test:emulators`: **12/12 testów** na lokalnych emulatorach demo Authentication i Firestore.
- Chromium: **6/6 testów** z `execution-history.spec.ts`, `period-comparison.spec.ts` i `dashboard-running-blocks.spec.ts`. Testy historii obejmują dodanie w obu edytorach, kontekst sportu niezależny od filtra, pełną historię aktywności, pominięcia i przyszłe wpisy, zatwierdzenie powiązania przez dotychczasowy edytor, aktualizację wyników, fokus i klawiaturę, zmianę kolejności i szerokości oraz odświeżenie strony. Sprawdzono ekrany 1400 px / jasny i 390 px / ciemny oraz zrzuty obu układów.

Nie uruchamiano całego zestawu E2E ani połączeń z prawdziwymi Strava/Gemini. Nie wdrażano reguł do chmurowego Firebase. Narzędzia zgłosiły ostrzeżenie o wieku danych Browserslist, a testowy serwer o zajętym porcie HMR 24678 przy działającym serwerze deweloperskim; powyższe kontrole zakończyły się pomyślnie.
