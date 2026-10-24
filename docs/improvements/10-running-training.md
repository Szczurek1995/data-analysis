# Bieganie: porównania, cele i realizacja planu

## Funkcje

1. Charts porównuje dwa własne zakresy dat. Skróty wybierają ostatnie cztery pełne tygodnie i poprzednie cztery albo dwa ostatnie pełne miesiące. Wyświetlane są oba wyniki, różnica i procent; dla zerowej podstawy procent jest niedostępny. Zwiększenie objętości nie jest oznaczane jako poprawa formy.
2. Cele biegania powtarzają się co tydzień lub miesiąc. Dystans, czas i liczba treningów korzystają z tych samych obliczeń co pozostałe podsumowania. Zapis tej samej pary okres/metryka aktualizuje cel. Running goals można dodać do Custom.
3. Kalendarz przyjmuje przyszłe treningi z opcjonalnymi parametrami. Wspólny edytor obsługuje datę, rodzaj, opis, dystans, czas, notatki, wysiłek i przypisanie Strava. Widoczność planu i aktywności jest niezależna.
4. Sugestie wykonania obejmują nieprzypisane biegi z tego samego dnia. Użytkownik może wybrać inną datę i cofnąć przypisanie. Zapis transakcyjny i reguły Firestore chronią wzajemność powiązań oraz relację jeden do jednego. Brak powiązania po dacie planu oznacza Needs review; Skipped wymaga jawnego wyboru.
5. Tygodniowe podsumowanie pokazuje realizację oraz plan i wykonanie dla przypisanych jednostek z podanymi celami. Wykresy tempa i tętna wykorzystują prawidłowe dane biegowe, bez zastępowania braków zerami lub czasem całkowitym.
6. Gemini zwraca tekst analizy oraz zwalidowaną propozycję treningów na kolejny tydzień. Serwer pobiera zapisany plan, notatki, wysiłek i wykonanie wyłącznie z konta użytkownika. Zatwierdzenie jest oddzielone od zapisu analizy. Można poprawić propozycję oraz jawnie wybrać istniejące niewykonane jednostki do zastąpienia.

## Zgodność i dane

- Istniejące analizy HTML nie są przekształcane automatycznie. Szkice analiz odzyskiwane w sesji obejmują również propozycje strukturalne.
- Aktywności, preferencje generowania i personalizacja zachowują dotychczasowy zapis. Nowe kolekcje opisano w `FIREBASE.md`; nie jest wymagana migracja danych.
- Każdy plan ma znacznik zatwierdzenia powiązany z ID analizy, co zapobiega wielokrotnemu dodaniu przy ponowieniu. Usunięcie analizy domyślnie zachowuje dane treningowe; dialog pozwala osobno potwierdzić usunięcie powiązanych wpisów kalendarza. Aktywności Strava pozostają zachowane.
- Nowe subskrypcje są czyszczone przy zmianie konta, odrzucają spóźnione odpowiedzi i mają własne raportowanie błędów. Edytor chroni przed nadpisaniem treningu zmienionego w innej karcie. Ręczny trening zachowuje ID przy ponawianiu zapisu.
- Cele i porównania mają jawnie opisany zakres niezależny od filtrów aktywności. Wykresy tempa i tętna przestrzegają wspólnych filtrów.
- Porównania, cele i tempo/tętno korzystają z `DashboardGrid`, `DashboardBlockHeader` i `DashboardBlockControls`, tak samo jak inne bloki Charts i Custom. Układy sprzed tej zmiany automatycznie otrzymują trzy dawne stałe sekcje jako bloki na końcu. `layout.blocksVersion: 2` rozróżnia je od nowych układów, w których użytkownik świadomie usunął blok. Kolejność, szerokości i zapisane presety korzystają z istniejących preferencji konta; nowe reguły Firestore nie są potrzebne.

## Uruchomienie

Do używania nowych kolekcji w chmurze wymagane są aktualne `firestore.rules`. Zmiana reguł nie jest publikowana automatycznie. Lokalne testy używają projektu demo i emulatorów; nie zmieniają danych produkcyjnych.

## Przeciąganie planu w kalendarzu

- Osobne etykiety pozwalają przesuwać pojedyncze treningi, także gdy jednego dnia zaplanowano ich kilka. Obsługiwane są wskaźniki myszy i dotyku oraz skróty Alt + strzałki (poziomo o dzień, pionowo o tydzień).
- Dopuszczalne są dzisiaj i przyszłe daty, niezależnie od obecnej daty treningu. Zakończone lub pominięte jednostki nie podlegają przeciąganiu; ukończone mają zieloną ramkę w kalendarzu i szczegółach.
- Upuszczenie poza kalendarzem, na przeszłą datę lub anulowanie nie zapisuje zmian. Zapis korzysta z istniejącej transakcji i pierwotnego obrazu treningu, chroniąc przed zmianą powiązania lub notatek w innej karcie. Po potwierdzeniu kalendarz otwiera docelowy miesiąc i przywraca fokus etykiety.
- 14 testów logiki obejmuje granicę dzisiejszego dnia, zmianę daty o północy, anulowanie, dotyk, błąd zapisu i zmianę konta. Zaliczone również 34 istniejące testy kalendarza/dashboardu i zapisu oraz dwa scenariusze E2E przeciągania i klawiatury z zapisem w emulatorze.
- Ta zmiana nie wymaga nowych reguł ani ponownego wdrażania Firestore.

## Weryfikacja

- `npm test -- --reporter=dot`: 461/461 testów jednostkowych w 44 plikach. Pokrywają m.in. pełne tygodnie i miesiące, granicę roku, rok przestępny, zmianę czasu, brak metryk, zerową podstawę, walidację planu, powiązania, stare wersje edytowanych treningów i zmianę konta.
- `npm run test:emulators`: 9/9 testów na lokalnych emulatorach. Nowe przypadki sprawdzają izolację danych treningowych, wzajemność powiązań i jednoczesne przypisanie tego samego biegu.
- `npm run test:e2e`: 13/13 scenariuszy Chromium. Cztery nowe sprawdzają cele i ponowne zapisy, edycję na telefonie i ręczne zatwierdzenie sugestii, podgląd/edycję/import propozycji oraz planowanie przy pustej historii Strava. Pozostałe chronią dotychczasowe filtry, synchronizację, szkice i dashboard.
- `npm run typecheck`, `npm run lint`, `npm run build` i `git diff --check`: zaliczone. Build zachowuje wcześniejsze ostrzeżenia sourcemap Tailwind.
- Obejrzano zrzuty Charts, kalendarza na telefonie i przeglądu propozycji. Formularz celu liczby biegów otrzymał odrębne minimum całkowite, po wykryciu konfliktu natywnej walidacji HTML w E2E.
- Konfiguracja testowa oddziela generowane pliki, cache Vite i ustawienia developerskie od zwykłego uruchomienia. Build i E2E weryfikowano również osobno po wykryciu konfliktu optymalizowanych zależności.
- Nie wywoływano prawdziwych API Strava/Gemini i nie publikowano reguł w chmurowym Firebase. Testy usług zewnętrznych korzystają z atrap; zapis i reguły sprawdzono na rzeczywistych SDK z emulatorami demo.
