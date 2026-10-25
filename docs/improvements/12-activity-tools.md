# Zakresy dat, wyszukiwanie i kopiowanie treningów

## Decyzje produktowe

Eksport CSV jest trwale poza zakresem produktu, również w przyszłości. Ten etap obejmuje wyłącznie zakresy dat, lokalne wyszukiwanie i kopiowanie wpisów planu.

## Zachowanie

- `Custom range` we wspólnym filtrze okresu otwiera istniejący wybór zakresu dat. Apply zatwierdza obie granice; Cancel zachowuje poprzedni filtr. Zakres jest włącznie z oboma dniami, nie może kończyć się w przyszłości i jest zapamiętywany wraz z presetami. Calendar, porównania i cele cykliczne zachowują własne zakresy.
- Zakresy do 366 dni są grupowane tygodniowo, dłuższe miesięcznie. Graniczne koszyki są przycięte i oznaczone jako niepełne; puste okresy pozostają widoczne. Stare ustawienia nadal działają, a nieprawidłowy zapisany zakres wraca do 12 tygodni.
- Każda tabela ma niezależne `Search activities`. Wyszukiwanie po nazwie ignoruje wielkość liter, diakrytykę i skrajne spacje, działa przed paginacją i resetuje stronę. Nie jest zapisywane ani przekazywane innym widokom. Sumy tygodniowe i Progress nie zmieniają się pod wpływem frazy.
- `Copy workout` w edytorze i `Copy week` w kontrolkach kalendarza otwierają wspólny podgląd. Kopiowane są zapisane wpisy planu, także ukończone i pominięte; aktywności Strava nie są kopiowane.
- Kopia zachowuje sport, rodzaj, opis, dystans i czas. Dostaje nowe ID i pusty stan wykonania, bez powiązania z analizą, aktywnością Strava, notatek i odczuwanego wysiłku. Tydzień zachowuje pozycje dni względem poniedziałku. Domyślna data jest o tydzień późniejsza, przesuwana o kolejne tygodnie, aż najwcześniejsza kopia nie będzie w przeszłości.
- Checkboxy pozwalają wybrać 1–100 wpisów. Podgląd pokazuje istniejące treningi na docelowych datach; ich zatwierdzenie dodaje wpisy bez zastępowania istniejących.
- Zapis wszystkich kopii jest atomowy i niezależny od publikowania planu AI. Stabilne ID pozwalają bezpiecznie ponowić niepotwierdzony zapis. Po próbie zapisu wybór pozostaje zablokowany, aby retry potwierdzało tę samą operację. Zmiana konta zamyka dialog.

## Weryfikacja

Testy obejmują lokalne granice dat, DST, grupowanie i presety, niezależność wyszukiwania i paginacji, zachowanie sum, kopiowanie wielu sportów i czyszczenie stanu, atomowość i retry po utracie potwierdzenia, zmianę konta oraz scenariusze Chromium dla szerokości 1400 i 390 px.

Wyniki końcowe:

- 531/531 testów jednostkowych w 59 plikach.
- 11/11 testów lokalnych emulatorów Firebase.
- 39/39 scenariuszy Chromium w pełnym przebiegu; po ostatnich poprawkach ponownie zaliczono wszystkie 4 nowe scenariusze desktop/mobile.
- Lint, typecheck, build produkcyjny i kontrola diffu zaliczone. Build zgłasza wcześniejsze ostrzeżenia sourcemap Tailwind.
- Testy przeglądarkowe wykryły przejmowanie fokusu przez zamykaną listę okresów przy otwieraniu dialogu. Powrót fokusu listy jest teraz blokowany, gdy otwarty jest dialog zakresu; zamknięcie dialogu przywraca fokus do wyboru okresu.
- Osobny test potwierdza, że edycja samych dat wysyła okres i zakres razem. Retry zapisanej kopii działa także po północy, a nowa operacja do przeszłej daty nadal jest odrzucana.
- Sprawdzono wizualnie dialog zakresu w Chromium. Nie wdrażano niczego do chmurowego Firebase; własne serwery i emulatory testowe zatrzymano, a narzędzia diagnostyczne usunięto.
