# Krok 4 — wydajność dashboardu

Status: wykonany.

## Co zrobiłem

Dodałem dashboard-data.ts: każdy DashboardGrid współdzieli zestawy danych według typu aktywności i okresu. Bloki z identycznymi filtrami korzystają z tego samego wyniku, a własne filtry zachowują niezależność. Agregacje wykresów są leniwe: sam blok tabeli lub kalendarza ich nie uruchamia. Usunąłem dodatkową agregację w ActivitiesChart używaną tylko do wyboru opisu grupowania.

Zmiana danych i filtrów unieważnia wyniki reaktywnie. Zmiana lokalnego dnia jest sprawdzana co minutę i po aktywacji widoku. Pamięć obliczeń należy do pojedynczego dashboardu.

## Weryfikacja

dashboard-data.test.ts potwierdza pojedynczą agregację dla tych samych filtrów, przeliczanie po zmianach i niezależne, leniwe zestawy. Istniejące testy dashboardu przechodzą. Pełny zestaw: 424 zaliczone. Lint, typecheck i build zaliczone. Nie deklaruję przyspieszenia w milisekundach bez pomiaru na rzeczywistej historii.
