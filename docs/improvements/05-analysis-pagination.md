# Krok 5 — stronicowanie analiz

Status: wykonany.

## Co zrobiłem

Dodałem serwis analysis-history.ts. Początkowo odczytuje maksymalnie 21 dokumentów: 20 do wyświetlenia i jeden do wykrycia kolejnej strony. Przycisk Load older analyses rozszerza zakres o 20. Zamiast niezależnych kursorów stosuję rosnące okno subskrypcji, dzięki czemu wczytane wpisy reagują również na usunięcia i nowe analizy.

Przy błędzie doczytania bieżąca lista zostaje zachowana i dostępne jest ponowienie. Odczyt ma timeout, stare callbacki konta są odrzucane. Interfejs Select loaded wyraźnie ogranicza zbiorcze zaznaczanie do wczytanych wpisów; znikające wpisy są usuwane z zaznaczenia. useFirestoreData zachowuje dotychczasowe metody i udostępnia dodatkowe stany oraz loadMoreAnalyses.

## Kompromis

Rozszerzenie żywego okna wymaga ponownego odczytu aktualnego zakresu. Zapewnia spójność edycji i usunięć przy prostym modelu danych; ogranicza koszt początkowego ładowania. Aktywności nadal są pobierane w całości, aby wykresy i podsumowania nie były niepełne. Migracja danych ani nowe indeksy nie są potrzebne.

## Weryfikacja

analysis-history.test.ts: strony 20/40/45, zmiany i usunięcia na żywo, brak duplikatów, odrzucenie callbacków poprzedniego konta oraz timeout z zachowaniem danych i skutecznym ponowieniem. Pełny zestaw jednostkowy: 424 zaliczone. Chromium potwierdziło stronicowanie 20/25. Rozszerzony test potwierdził także, że zaznaczenie 20 wpisów nie zaznacza automatycznie pięciu później doczytanych: etykieta zmienia się z 20/20 na 20/25.
