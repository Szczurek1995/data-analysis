# Krok 7 — widoczność i przełączanie kolumny Progress

Status: wykonany. Zmiana na podstawie komentarza do widoku Activities / Table.

## Co zrobiłem

- Progress jest dostępny dla każdego konkretnego typu aktywności, w tym Ride, Swim i WeightTraining, a ukryty dla All.
- Kolumnę można wyłączać i włączać w istniejącym wyborze kolumn. Ustawienie jest zapisywane razem z pozostałymi kolumnami i zachowywane po przeładowaniu oraz zmianie filtra.
- Reguła działa również w tabelach dashboardu; ich edytor oferuje wybór Progress.
- Wspólny moduł activity-columns.ts zastępuje dwie oddzielne listy kolumn. Dodane columnsVersion: 2 rozróżnia starsze ustawienia, w których obowiązkowy Progress nie był zapisywany w liście, od nowej, świadomej decyzji o jego ukryciu. Zachowane zostają pozostałe wybrane kolumny i zapisane filtry.
- Nazwy proponowane dla zapisanych filtrów uwzględniają Progress tylko przy konkretnym typie aktywności.

## Weryfikacja

- Testy jednostkowe: migracja istniejących preferencji i zapisanych filtrów, trwałe wyłączenie kolumny, niezależna konfiguracja tabel dashboardu oraz zachowanie pustego wyboru kolumn.
- Test Chromium z emulatorami: istniejące ustawienia Ride pokazują Progress; wyłączenie utrzymuje się po przeładowaniu; ponowne włączenie działa; Swim, WeightTraining i Run pokazują kolumnę; All ukrywa zarówno kolumnę, jak i jej opcję w wyborze kolumn. Test zaliczony.
- Lint i kontrola typów zaliczone.
- Pełny zestaw jednostkowy: 427/427 testów w 39 plikach. Kontrola diff bez błędów białych znaków.
