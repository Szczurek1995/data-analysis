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
- `DatePicker` obsługuje datę. `ActivityDateRangePicker` składa zakres z dwóch takich pól.
- `FormField group` opisuje grupy przycisków wyboru, np. dni treningowych, przez `role="group"` i wspólną nazwę.

Szerokość i położenie to własności układu. Preferuj ustawianie ich na kontenerze `FormField`, np. `class="w-32 max-w-full"` lub `sm:col-span-2`; wąska kontrolka może mieć własną szerokość, gdy jej etykieta potrzebuje więcej miejsca. Wygląd pól pochodzi z `app/components/ui/form-control.ts`. Pola jednoliniowe mają wysokość `h-9`; nie dodawaj lokalnych marginesów pomiędzy etykietą a kontrolką.

## Zaznaczenia i akcje

`CheckboxField` łączy wspólny `Checkbox` z etykietą i opcjonalnym opisem. `v-model` służy do wartości logicznej; `v-model:values` wraz z `value` służy do listy zaznaczonych wartości. W tabelach bez widocznej etykiety używaj bezpośrednio `Checkbox` z nazwą dostępną dla czytnika ekranu.

Przyciski korzystają z `Button`. Akcje usuwania korzystają z `DeleteButton`, który zapewnia jedną ikonę i warianty `destructive-ghost`, `destructive-outline` oraz `destructive` dla potwierdzenia. Nie kopiuj klas czerwonego tekstu i ikon do kolejnych miejsc.

Nagłówki bloków Charts i Custom korzystają z `DashboardBlockHeader` w `DashboardGrid`. Obsługa przeciągania i szerokości pozostaje w `DashboardBlockControls`.

## Kontrola spójności

`npm run lint` blokuje surowe `input`, `textarea`, `select` i `label` poza biblioteką UI oraz lokalne nadpisywanie wyglądu kontrolek i odstępu `FormField`. Zmiany wspólnego wyglądu wprowadzaj w komponentach bazowych, tak aby obejmowały wszystkie formularze jednocześnie.
