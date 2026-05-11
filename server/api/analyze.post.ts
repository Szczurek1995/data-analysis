import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ActivityModel } from "~/app/utils/types/types";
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

  const filterActivity = (activity: any) => ({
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
  Na podstawie danych aktywności oceń obciążenie, intensywność, tempo, tętno oraz regenerację. Zaproponuj plan treningowy do zawodów w formie tabelki. Całą odpowiedź zapisz w formacie HTML, ale bez styli i znaczników body i html, sam kod do wdrożenia z klasami tailwindcss v4.1 (weź pod uwagę dark mode).

  Dodatkowy kontekst użytkownika:
  ${description ? "- Opis: " + description : ""}
  - Data zawodów: ${date ? date.day + "/" + date.month + "/" + date.year : "brak"}
  - Ilość dni biegania w tygodniu: ${days || "zaproponuj odpowiednią zgodnie z moimi aktywnościami"}
  - Dystans zawodów: ${distance + "km" || "brak"}
  ${selectedDays.length > 0 ? "- Wybrane dni treningowe: " + selectedDays.join(", ") : ""}
  ${longRunDay ? "- Dzień długiego biegu: " + longRunDay : ""}
  ${trainingGoal ? "- Cel treningowy: " + (trainingGoalMap[trainingGoal] || trainingGoal) : ""}
  - Aktualna data: ${new Date().toLocaleString()}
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
