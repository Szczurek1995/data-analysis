# Wspólne zapisane filtry

## Plan

1. Udostępnić jedną listę zapisanych filtrów i skrótów w Table, Charts oraz Custom.
2. Zapisywać wspólny sport i okres; opcjonalnie dołączać kolumny i rozmiar strony Table lub układ Charts.
3. Przenieść starsze presety bez utraty nazw, kolejności i świadomie zapisanych ustawień widoku. Calendar pozostaje niezależny.
4. Sprawdzić migrację, CRUD, przełączanie tabów, trwałość, ekran mobilny, testy jednostkowe, Chromium, lint i typy.

## Wykonanie

- Jeden komponent `SavedActivityViews` działa w `ActivitiesMain`. Przycisk, skróty, wybór presetu i okno zarządzania są wspólne dla Table, Charts i Custom. Calendar ukrywa ten panel i zachowuje wspólne filtry na powrót.
- Usunięto osobne instancje i miejsca docelowe skrótów z Table i Charts. Wszystkie trzy widoki korzystają z tej samej listy `presets` i kolejności `presetOrder` w preferencjach konta oraz istniejącego mechanizmu zapisu Firestore.
- Nowy preset domyślnie zawiera nazwę, sport i okres. W oknie zapisu można dołączyć kolumny i rozmiar strony Table albo układ Charts. Ustawienia te działają w przypisanym widoku, niezależnie od taba, z którego zastosowano preset. Custom zachowuje własny układ.
- Starsze presety Table zachowują kolumny, rozmiar strony i sport, a przy braku okresu używają całej historii. Presety Charts zachowują sport i okres; układ przenoszony jest tylko przy wcześniejszym `includeLayout: true`. Nazwy, ID i kolejność pozostają zachowane. Nowy format nie ma pola `view` ani podziału list na taby.
- Zastosowanie presetu bez dołączonego wyglądu zachowuje kolumny i układ. Zmiana samego wyglądu nie oznacza zmodyfikowania takiego presetu. Sugestia nazwy opiera się na sporcie i okresie.
- Zachowano tworzenie, zmianę nazwy, nadpisywanie, usuwanie, stany zapisu i ponawianie po błędzie. Plan główny i dokumentację PL/EN uzupełniono.

## Weryfikacja

- 433/433 testy jednostkowe w 41 plikach: migracja i jej powtarzalność, wspólne presety, zachowanie opcjonalnego wyglądu, kolejność, CRUD oraz dotychczasowe funkcje.
- Lint i kontrola typów zaliczone. `git diff --check` bez błędów białych znaków.
- 9 unikalnych scenariuszy Chromium zaliczonych: 8 w pełnym przebiegu oraz nowy scenariusz wspólnych presetów w powtórce po doprecyzowaniu selektora dwóch przycisków Close. Nowy test obejmuje tworzenie w Custom, obecność i aktywność skrótów we wszystkich trzech tabach, zmianę nazwy w Charts, nadpisanie w Table, usunięcie w Custom, trwałość po przeładowaniu oraz ukrycie panelu w Calendar. Istniejące testy sprawdziły też migrację, kolumny Progress i ekran 390 px.

Testy przeglądarkowe korzystają z lokalnych emulatorów Firebase i atrap zewnętrznych integracji. Migracja odbywa się podczas normalizacji odczytu, a kolejny zapis preferencji utrwala nowy format.
