# Krok 3 — synchronizacja Strava

Status: wykonany.

## Co zrobiłem

Synchronizacja ponownie pobiera 30 dni przed kursorem ostatniej zapisanej aktywności, z dodatkową sekundą nakładania granicy. Zachowałem pełną pierwszą synchronizację, stałą górną granicę pobierania stron, deduplikację po ID i ręczne odświeżanie historii. Kursor nadal przesuwa się dopiero po potwierdzeniu wszystkich zapisów i nie cofa się. Uaktualniłem opis w interfejsie.

## Weryfikacja

Zaliczone testy zaległego treningu starszego od kursora, nakładania okresu na wszystkich stronach, pierwszego pobrania, deduplikacji i błędu dalszej strony. Testy serwisu potwierdzają brak przesunięcia kursora po błędzie zapisu. Pełny zestaw jednostkowy: 424 zaliczone. Test Chromium synchronizacji przeszedł: zapis kursora jest odczytywany po potwierdzeniu, a aktywności odtwarzają się po przeładowaniu. Pełny przebieg Chromium: 4/4 zaliczone.

## Ograniczenie

Więcej odczytów Strava. Zmiany starsze niż okno wymagają ręcznego odświeżenia historii. Synchronizacja nie usuwa zapisanych rekordów na podstawie ich braku w Strava.
