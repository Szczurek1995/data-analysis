# Krok 1 — postęp tygodniowy

Status: wykonany.

## Co zrobiłem

Dodałem activity-progress.ts i podłączyłem tabelę do wspólnych obliczeń. Każde podsumowanie porównuje własny sport z bezpośrednio poprzednim tygodniem kalendarzowym. Nie używa sport_type pierwszej aktywności ani nie przeskakuje pustych tygodni. Brak podstawy daje neutralną kreskę; brak zmiany daje neutralne 0%. Wyniki są obliczane reaktywnie dla tygodni i sportów.

## Weryfikacja

Testy activity-progress.test.ts: mieszane sporty i podtyp TrailRun, luka tygodniowa, przełom roku ISO i brak zmiany. Zaliczone w pełnym zestawie 424 testów jednostkowych. Lint, typecheck i build zaliczone.
