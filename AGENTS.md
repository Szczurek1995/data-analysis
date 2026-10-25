# Preferencje współpracy

- Eksport CSV jest trwale poza zakresem produktu. Nie proponuj ani nie wdrażaj go również w przyszłości.

- Gdy zauważysz lepsze rozwiązanie niż zaproponowane lub aktualnie wdrażane, zaproponuj je z własnej inicjatywy i krótko wyjaśnij korzyści oraz istotne kompromisy. Nie czekaj, aż użytkownik sam wskaże usprawnienie.
- Szczególnie zwracaj uwagę na możliwość wykorzystania istniejących komponentów i wspólnej logiki zamiast utrzymywania kilku podobnych rozwiązań. Uwzględniaj spójność interfejsu, prostotę utrzymania i wygodę użytkownika.
- Propozycje mają być konkretne, dopasowane do bieżącego zadania i respektować ustalony zakres oraz decyzje użytkownika.
- Wszystkie pola wyboru daty w formularzach mają korzystać z `app/components/shared/DatePicker.vue`. Zakresy dat mają używać `ActivityDateRangePicker.vue`, który składa się z dwóch instancji tego samego komponentu. Nowe pola nie mogą używać natywnego `input type="date"` ani osobnej implementacji ikony lub popovera kalendarza.
- Wszystkie listy wyboru w interfejsie mają korzystać ze wspólnych komponentów z `app/components/ui/select`, z etykietą dostępną dla czytników ekranu. Nie używaj natywnego `<select>` obok istniejących komponentów `Select`.
- Bloki Charts i Custom mają korzystać z `DashboardGrid` i wspólnego `DashboardBlockHeader` z kontrolkami `DashboardBlockControls`. Nie dodawaj stałych sekcji poza siatką ani osobnych implementacji przeciągania i zmiany szerokości; nowe rodzaje bloków podłączaj do istniejącego modelu i zapisu układu.
- Przed dodaniem elementu UI sprawdź istniejące komponenty. Formularze korzystają z `FormField` (stały `grid gap-2` między etykietą a kontrolką), `Input`, `Textarea`, `Select`, `DatePicker` i `CheckboxField`. Nie nadpisuj lokalnie ich kolorów, obramowania, wysokości, paddingu ani fokusu. Lokalne różnice mogą dotyczyć układu i szerokości; preferuj ich ustawianie na kontenerze pola. Wspólne style kontrolek znajdują się w `app/components/ui/form-control.ts`. Surowe pola HTML poza biblioteką UI są blokowane przez ESLint.
- Akcje usuwania mają używać `DeleteButton`, z wariantem odpowiednim dla przycisku zwykłego, obrysowanego lub potwierdzenia. Nie kopiuj klas kolorów i ikon do kolejnych formularzy. Powtarzające się wzorce wydzielaj do istniejącej warstwy UI, zachowując działanie klawiatury, etykiety, walidację i stany disabled.
