import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ActivityModel } from "~/utils/types/types";
import {
  validateArray,
  validateString,
  validateNumber,
  validateDateObject,
  validateActivity,
  collectErrors,
  estimatePayloadSize,
  MAX_PAYLOAD_SIZE,
} from "../utils/validation";
import { createLogger } from "../utils/logger";

const log = createLogger("analyze");

export default defineEventHandler(async (event) => {
  const body = await readBody(event);

  // --- Payload size check ---
  const payloadSize = estimatePayloadSize(body);
  if (payloadSize > MAX_PAYLOAD_SIZE) {
    return sendError(
      event,
      createError({
        statusCode: 413,
        statusMessage: `Payload too large (${(payloadSize / 1_000_000).toFixed(1)}MB). Maximum allowed: 1MB`,
      })
    );
  }

  // --- Validate body fields ---
  const errors = collectErrors([
    validateArray(body?.activities, "activities", { maxLength: 500, minLength: 1 }),
    validateString(body?.description, "description", { maxLength: 2000 }),
    validateDateObject(body?.date, "date"),
    validateNumber(body?.days, "days", { min: 1, max: 7 }),
    validateString(body?.distance, "distance", { maxLength: 10 }),
  ]);

  if (errors.length > 0) {
    return sendError(
      event,
      createError({
        statusCode: 400,
        statusMessage: "Validation failed",
        data: { errors },
      })
    );
  }

  // --- Validate individual activities (spot check first 5 for performance) ---
  const activities = body.activities as ActivityModel[];
  const activityCheckCount = Math.min(activities.length, 5);
  const activityErrors = collectErrors(
    activities
      .slice(0, activityCheckCount)
      .map((act, i) => validateActivity(act, i))
  );

  if (activityErrors.length > 0) {
    return sendError(
      event,
      createError({
        statusCode: 400,
        statusMessage: "Invalid activity data",
        data: { errors: activityErrors },
      })
    );
  }

  // --- Validate API key ---
  const config = useRuntimeConfig();
  const googleKey = config.googleApiKey;

  if (!googleKey) {
    return sendError(
      event,
      createError({ statusCode: 500, statusMessage: "Google API key missing" })
    );
  }

  // --- Process activities ---
  const description = body.description || "";
  const date = body.date || null;
  const distance = body.distance || "0";
  const days = body.days;
  const selectedDays: string[] = Array.isArray(body.selectedDays) ? body.selectedDays : [];
  const longRunDay: string = body.longRunDay || "";
  const trainingGoal: string = body.trainingGoal || "";

  const genAI = new GoogleGenerativeAI(googleKey);

  const filterActivity = (activity: ActivityModel) => ({
    type: activity.sport_type || activity.type || null,
    distance: (activity.distance / 1000).toFixed(2) || 0,
    moving_time:
      new Date(activity.moving_time * 1000).toISOString().slice(11, 19) || 0,
    elapsed_time:
      new Date(activity.elapsed_time * 1000).toISOString().slice(11, 19) || 0,
    start_date: new Date(activity.start_date).toLocaleString() || null,
    average_heartrate: activity.average_heartrate || null,
    max_heartrate: activity.max_heartrate || null,
    total_elevation_gain: activity.total_elevation_gain || 0,
  });

  const filteredActivities = activities.map(filterActivity);

  const trainingGoalMap: Record<string, string> = {
    race: "Przygotowanie do zawodów",
    endurance: "Budowanie wytrzymałości",
    speed: "Poprawa tempa/prędkości",
    weight_loss: "Redukcja masy ciała",
    general_fitness: "Ogólna kondycja",
  };

  const instructionPrompt = `
Jesteś ekspertem od planowania treningów biegowych. Na podstawie danych aktywności przygotuj szczegółową analizę i plan treningowy.

STRUKTURA ODPOWIEDZI (zachowaj kolejność sekcji):

1. PODSUMOWANIE AKTUALNEJ FORMY
- Krótka ocena (3-5 punktów): średnie tempo, tętno, tygodniowa objętość, tendencja (progres/regres), regeneracja
- Mocne strony i obszary do poprawy

2. PLAN TRENINGOWY
- Tabelka tydzień po tygodniu aż do daty zawodów
- Kolumny: Dzień | Typ treningu | Dystans | Tempo/Intensywność | Uwagi
- Uwzględnij periodyzację (budowanie bazy → tempo → tapering)
- Oznacz dni odpoczynku

3. KLUCZOWE WSKAZÓWKI
- 3-5 konkretnych rekomendacji dotyczących tempa, regeneracji, odżywiania przedstartowego

FORMAT ODPOWIEDZI:
- Cała odpowiedź w HTML (bez tagów html, head, body — sam content)
- Użyj Tailwind CSS v4.1 z obsługą dark mode
- Sekcje: użyj <h3 class="text-lg font-semibold mb-3 mt-6 dark:text-white">
- Tabelki: <table class="w-full text-sm border-collapse mb-6"> z <thead class="bg-zinc-100 dark:bg-zinc-800"> i <th class="px-3 py-2 text-left font-medium">
- Komórki: <td class="px-3 py-2 border-t border-zinc-200 dark:border-zinc-700">
- Listy: <ul class="list-disc pl-5 space-y-1 text-sm mb-4 dark:text-zinc-300">
- Wyróżnienia: <span class="font-medium text-emerald-600 dark:text-emerald-400"> dla pozytywów, <span class="font-medium text-amber-600 dark:text-amber-400"> dla ostrzeżeń
- Nie używaj inline styles, tylko klasy Tailwind
- Zachowaj czytelne odstępy między sekcjami

KONTEKST UŻYTKOWNIKA:
${description ? "- Dodatkowy opis: " + description : ""}
- Data zawodów: ${date ? date.day + "/" + date.month + "/" + date.year : "brak (zaproponuj ogólny plan 12-tygodniowy)"}
- Dni biegania w tygodniu: ${days || "zaproponuj odpowiednią liczbę na podstawie aktywności"}
- Dystans zawodów: ${distance || "brak"}
${selectedDays.length > 0 ? "- Konkretne dni treningowe: " + selectedDays.join(", ") : ""}
${longRunDay ? "- Preferowany dzień długiego biegu: " + longRunDay : ""}
${trainingGoal ? "- Cel treningowy: " + (trainingGoalMap[trainingGoal] || trainingGoal) : ""}
- Aktualna data: ${new Date().toLocaleDateString("pl-PL")}

WAŻNE:
- Odpowiadaj konkretnie i zwięźle, bez wstępów typu "Oto analiza..."
- Nie powtarzaj danych wejściowych w odpowiedzi
- Dostosuj plan do aktualnego poziomu użytkownika widocznego w danych
- Jeśli brak daty zawodów, zaproponuj plan ogólny na 12 tygodni
`;

  const activityPrompt = `Activity JSON:\n${JSON.stringify(
    filteredActivities,
    null,
    2
  )}`;

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
    });

    const response = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: instructionPrompt }],
        },
        {
          role: "user",
          parts: [{ text: activityPrompt }],
        },
      ],
    });

    const text = response.response.text() || "";
    return { analysis: text };
  } catch (error: any) {
    log.error("Gemini API error", {
      message: error?.message,
      status: error?.status,
    });

    return sendError(
      event,
      createError({
        statusCode: 500,
        statusMessage: "Gemini API error",
        data: error?.message || error,
      })
    );
  }
});
