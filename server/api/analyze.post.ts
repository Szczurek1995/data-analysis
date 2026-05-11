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
} from "~/server/utils/validation";
import { createLogger } from "~/server/utils/logger";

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

  const instructionPrompt = `
  Based on the activity data, evaluate training load, intensity, pace, heart rate, and recovery. Propose a training plan for the competition in table format. Write the entire response in HTML format, without style tags, body or html elements — just the code ready to embed with Tailwind CSS v4.1 classes (take dark mode into account).

  Additional user context:
  ${description ? "- Description: " + description : ""}
  - Competition date: ${date ? date.day + "/" + date.month + "/" + date.year : "not specified"}
  - Running days per week: ${days || "suggest an appropriate number based on my activities"}
  - Competition distance: ${distance + "km" || "not specified"}
  - Current date: ${new Date().toLocaleString()}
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
