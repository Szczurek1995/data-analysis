import { GoogleGenerativeAI } from "@google/generative-ai";
import { log } from "console";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const activities = body.activities;
  const description = body.description || "";
  const date = body.date || null;
  const distance = body.distance || 0;
  const days = body.days;

  if (!activities) {
    return sendError(
      event,
      createError({ statusCode: 400, statusMessage: "No activities" })
    );
  }

  const config = useRuntimeConfig();
  const googleKey = config.googleApiKey;

  if (!googleKey) {
    return sendError(
      event,
      createError({ statusCode: 500, statusMessage: "Google API key missing" })
    );
  }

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

  const filteredActivities = Array.isArray(activities)
    ? activities.map(filterActivity)
    : filterActivity(activities);

  const instructionPrompt = `
  Całą odpowiedź zapisz w formacie HTML, ale bez styli i znaczników body i html, sam kod do wdrożenia, czyli nagłówki, paragrafy, listy, tabelki, itp. Jesteś ekspertem od biegania i analiz treningowych. Na podstawie danych aktywności oceń obciążenie, intensywność, tempo, tętno oraz regenerację. Zaproponuj plan treningowy do zawodów w formie tabelki przygotowanej z wykorzystaniem klas tailwind css.

  Dodatkowy kontekst użytkownika:
  ${description ? "- Opis: " + description : ""}
  - Data zawodów: ${ date ? date.day+"/"+date.month+"/"+date.year: "brak"}
  - Ilość dni biegania w tygodniu: ${days || "zaproponuj odpowiednią zgodnie z moimi aktywnościami"}
  - Dystans zawodów: ${distance + "km" || "brak"}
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
    console.error("Gemini API error:", error);

    return sendError(
      event,
      createError({
        statusCode: 500,
        statusMessage: "Błąd Gemini API",
        data: error?.message || error,
      })
    );
  }
});
