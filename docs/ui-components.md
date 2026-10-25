# Wspólne elementy interfejsu

Przed dodaniem elementu sprawdź `app/components` i `app/components/ui`. Formularze korzystają z jednej biblioteki; nie tworzymy lokalnych wersji obramowań, kolorów, wysokości, paddingu, ikon ani stanów fokusu.

## Pola

`FormField` łączy etykietę, kontrolkę, opis i komunikat błędu. Każde pole ma **`grid gap-2`**. Komponent nadaje unikalne ID i przekazuje powiązania dostępności przez `controlAttrs`:

```vue
<FormField v-slot="{ controlAttrs }" label="Workout type">
  <Input v-bind="controlAttrs" v-model="kind" required maxlength="100" />
</FormField>
```

- `Input` obsługuje tekst i liczby; ograniczenia `min`, `max`, `step`, `required`, `disabled` pozostają na kontrolce.
- `Textarea` obsługuje dłuższy tekst. Ma wspólną minimalną wysokość; `rows` określa wielkość treści.
- `Select` / `SelectTrigger` / `SelectContent` / `SelectItem` obsługują listy. `controlAttrs` przekazujemy do `SelectTrigger`.
- Każdy `Select` ma wspólne pole wyszukiwania po etykietach (także dla wyboru wielu opcji). Pisanie na zamkniętej kontrolce otwiera wyszukiwanie. Filtrowanie nie zmienia zaznaczeń; fraza jest czyszczona przy zamknięciu. Własne złożone etykiety mogą podać `textValue` w `SelectItem`. Nie dodawaj osobnych implementacji wyszukiwania w formularzach.
- `DatePicker` obsługuje datę. `ActivityDateRangePicker` składa zakres z dwóch takich pól.
- `FormField group` opisuje grupy przycisków wyboru, np. dni treningowych, przez `role="group"` i wspólną nazwę.

Szerokość i położenie to własności układu. Preferuj ustawianie ich na kontenerze `FormField`, np. `class="w-32 max-w-full"` lub `sm:col-span-2`; wąska kontrolka może mieć własną szerokość, gdy jej etykieta potrzebuje więcej miejsca. Wygląd pól pochodzi z `app/components/ui/form-control.ts`. Pola jednoliniowe mają wysokość `h-9`; nie dodawaj lokalnych marginesów pomiędzy etykietą a kontrolką.

## Zaznaczenia i akcje

`CheckboxField` łączy wspólny `Checkbox` z etykietą i opcjonalnym opisem. `v-model` służy do wartości logicznej; `v-model:values` wraz z `value` służy do listy zaznaczonych wartości. W tabelach bez widocznej etykiety używaj bezpośrednio `Checkbox` z nazwą dostępną dla czytnika ekranu.

Przyciski korzystają z `Button`. Akcje usuwania korzystają z `DeleteButton`, który zapewnia jedną ikonę i warianty `destructive-ghost`, `destructive-outline` oraz `destructive` dla potwierdzenia. Nie kopiuj klas czerwonego tekstu i ikon do kolejnych miejsc.

Nagłówki bloków Charts i Custom korzystają z `DashboardBlockHeader` w `DashboardGrid`. Obsługa przeciągania i szerokości pozostaje w `DashboardBlockControls`.

Na szerokich ekranach `DashboardGrid` stosuje masonry: `useDashboardMasonry` mierzy naturalne wysokości kart, a CSS Grid wypełnia wolne miejsca. Pomiar reaguje na rozwijanie treści, zmianę szerokości, menu boczne i powrót do widoku. Na mniejszych ekranach pozostaje jedna kolumna. DOM, kolejność edytora i obsługi klawiaturą zachowują zapisany porządek, choć krótsze bloki mogą wizualnie wypełniać wcześniejsze luki. Pomiary są lokalne i nie trafiają do Firestore.

Stałe narzędzia nad przyciskami modala umieszczaj w slocie `footer-top` komponentu `DialogContent`. Ten obszar pozostaje poza przewijaną treścią i nie zasłania jej. Edytor Charts i Custom używa go do pojedynczej sekcji „Add block”, bez duplikowania kontrolek na początku i końcu listy.

Kalendarze korzystają ze wspólnego `ActivityCalendarPanel`. Poniżej 640 px `ActivityCalendarAgenda` układa pełne tygodnie od poniedziałku do niedzieli w pionową listę dni z podsumowaniami biegania. Połączony plan i aktywność mają jedną kartę. Wspólny szablon planowanego treningu zachowuje status, edycję i `useWorkoutMoving`; na telefonie tylko osobny uchwyt przechwytuje gest przeciągania, a reszta karty pozwala przewijać stronę. Daty i wybór dnia są współdzielone z siatką na większych ekranach. Obie wersje zawsze pokazują plany i aktywności Strava, bez lokalnych filtrów widoczności. Dodawanie korzysta ze wspólnego szablonu „Add run” przy konkretnym dniu, wyłącznie od dzisiaj; formularz zachowuje tę samą blokadę przeszłych dat.

## Kontrola spójności

`npm run lint` blokuje surowe `input`, `textarea`, `select` i `label` poza biblioteką UI oraz lokalne nadpisywanie wyglądu kontrolek i odstępu `FormField`. Zmiany wspólnego wyglądu wprowadzaj w komponentach bazowych, tak aby obejmowały wszystkie formularze jednocześnie.
