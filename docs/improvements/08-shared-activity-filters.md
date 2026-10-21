# Krok 8 — wspólne filtry aktywności

Status: wykonany.

## Zatwierdzony plan

Sport i okres wybierane obok tabów mają obowiązywać wspólnie w Table, Charts i Custom. Calendar zachowuje wszystkie sporty, pełną historię i własną nawigację miesięcy. Usuwamy filtry pojedynczych bloków. Kolumny, paginacja i układ pozostają lokalne dla widoku.

Preferencje otrzymują activityFilters jako jedyne źródło filtrów. Migracja bierze sport z Table i okres z Charts; wartości domyślne: wszystkie sporty, 12 tygodni. Starsze presety tabeli otrzymują całą historię, a presety wykresów zachowują okres. Zapisane widoki nadal mogą przenosić własne kolumny lub układ. Reset wspólnych filtrów oddzielamy od resetu kolumn i układu.

Tabela filtruje również okres i resetuje numer strony przy zmianie filtrów; Progress korzysta z pełnej historii wybranego sportu. Istniejące współdzielone agregacje dashboardu zostają zachowane.

## Zaplanowana weryfikacja

Migracja i jej ponowne wykonanie, ignorowanie starych pól, zapisane filtry, niezależne resety, brak filtrów bloków, porównanie Progress poza zakresem, puste wyniki, paginacja i zmiana dnia. Chromium: zmiany filtrów we wszystkich trzech tabach, przeładowanie, niezależny Calendar, stare filtry bloków i zachowanie kolumn. Testy jednostkowe, lint i typecheck.

## Wykonane zmiany i wyniki

- Dodano jeden komponent ActivityFilters w ActivitiesMain. Ten sam wybór jest widoczny w Table, Charts i Custom; w Calendar kontrolki wspólnych filtrów są ukryte. Nie dodano ustawień w Settings.
- Preferencje mają wersję 2 i jedno pole activityFilters. Usunięto sport tabeli, oddzielne filtry wykresów i Custom oraz ustawienia filtrów bloków z modelu i edytora. Stare ścieżki zapisów są ignorowane. Normalizacja migruje odczytane dane; następny zapis preferencji utrwala nową strukturę w istniejącym dokumencie Firestore, bez wdrażania reguł ani migracji chmury.
- Zapisane widoki przechowują wspólny sport i okres obok lokalnych kolumn lub opcjonalnego układu. Stare presety Table migrują do całej historii, presety Charts zachowują swój okres. Przywrócenie presetu aktualizuje wspólne filtry.
- Reset filters dotyczy wyłącznie wspólnego sportu i okresu. Reset columns zmienia tylko kolumny tabeli; reset układu nie zmienia filtrów. Paginacja pozostaje lokalna, a zmiana sportu lub okresu wraca na pierwszą stronę.
- Tabela korzysta ze wspólnej funkcji filtrowania czasu i sportu. Porównanie Progress ma osobny dostęp do pełnej historii wybranego sportu, także poza widocznym okresem. Rekordy bez prawidłowej daty pozostają dostępne w tabeli wyłącznie przy All history. Pusty wynik ma czytelny komunikat.
- Dashboard zachowuje jedną leniwą agregację dla wspólnych filtrów i ignoruje stare własne filtry bloków. Zachowane są ich tytuły, rozmiary, kolejność, kolumny i opcje wyglądu.
- Zachowano wcześniejszą poprawkę opcjonalnej kolumny Progress i jej migrację columnsVersion.

## Wyniki testów

- 432/432 testy jednostkowe w 41 plikach, w tym nowe testy migracji, presetów, niezależnych resetów oraz tabeli z Progress poza widocznym okresem, pustymi wynikami i resetowaniem paginacji.
- 3/3 nowe scenariusze Chromium: wspólne filtry i migracja bloków, pełna niezależność kalendarza (oba sporty i aktywność sprzed 120 dni), przeładowanie, resety, zapisane widoki oraz obsługa kontrolek na ekranie 390 px bez poziomego przepełnienia.
- 5/5 dotychczasowych scenariuszy Chromium zaliczonych w pełnym przebiegu: Progress, synchronizacja, odzyskiwanie szkicu, klawiatura w dashboardzie i stronicowanie analiz. Nowy test kalendarza wymagał poprawienia selektora dnia; po poprawce nowe scenariusze przeszły w osobnym przebiegu.
- Lint, typecheck i build zaliczone; kontrola diff bez błędów białych znaków.

## Przeniesienie ustawień i ograniczenia

Przy pierwszym odczycie wybieramy sport ze starej tabeli i okres ze starych wykresów, domyślnie all / 12 tygodni. Istniejące własne filtry bloków są celowo wycofane zgodnie z decyzją użytkownika; ich wygląd pozostaje zachowany. Wspólne filtry dotyczą sekcji Activities, a nie doboru aktywności do generowania analizy AI. Testy przeglądarkowe używają lokalnych emulatorów i atrap zewnętrznych integracji.

