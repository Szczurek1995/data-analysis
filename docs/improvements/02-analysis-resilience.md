# Krok 2 — odporność analizy AI

Status: wykonany.

## Co zrobiłem

Dodałem generate-analysis.ts z limitem 60 sekund, obejmującym wywołanie i odczyt odpowiedzi. Timeout przerywa żądanie przez AbortController i zwraca HTTP 504. Pusta odpowiedź zwraca HTTP 502 zamiast pozornego sukcesu. Limit prób zwraca retryAfterSeconds i nagłówek Retry-After; interfejs pokazuje czas ponowienia.

Zachowałem limit pięciu prób na dziesięć minut, wliczając awarie dostawcy. Nie ma automatycznych ponowień generujących kolejne koszty.

## Weryfikacja

Zaliczone testy: wiszące żądanie i abort, pusta odpowiedź, sukces i błąd dostawcy oraz przekazanie czasu ponowienia przez endpoint bez wywołania Gemini. Test emulatora potwierdza pozostałe 600 sekund limitu i atomowe ograniczenie równoległych prób. Pełny zestaw: 424 testy jednostkowe i 6 testów emulatorów zaliczone. Lint, typecheck i build zaliczone. Prawdziwe Gemini nie było wywoływane.
