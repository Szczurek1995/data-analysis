import { describe, it, expect } from "vitest";
import {
  validateArray,
  validateString,
  validateNumber,
  validateDateObject,
  validateActivity,
  collectErrors,
  estimatePayloadSize,
  MAX_PAYLOAD_SIZE,
} from "../../server/utils/validation";

describe("validateArray", () => {
  it("returns null for a valid array", () => {
    expect(validateArray([1, 2, 3], "items")).toBeNull();
  });

  it("rejects non-array values", () => {
    const result = validateArray("not an array", "items");
    expect(result).not.toBeNull();
    expect(result!.message).toContain("must be an array");
  });

  it("rejects null", () => {
    expect(validateArray(null, "items")).not.toBeNull();
  });

  it("rejects empty array when minLength is 1", () => {
    const result = validateArray([], "items", { minLength: 1 });
    expect(result!.message).toContain("at least 1");
  });

  it("allows empty array when minLength is 0", () => {
    expect(validateArray([], "items", { minLength: 0 })).toBeNull();
  });

  it("rejects array exceeding maxLength", () => {
    const bigArray = Array.from({length: 501}).fill(null);
    const result = validateArray(bigArray, "items", { maxLength: 500 });
    expect(result!.message).toContain("must not exceed 500");
  });

  it("allows array at exactly maxLength", () => {
    const arr = Array.from({length: 500}).fill(null);
    expect(validateArray(arr, "items", { maxLength: 500 })).toBeNull();
  });
});

describe("validateString", () => {
  it("returns null for a valid string", () => {
    expect(validateString("hello", "name")).toBeNull();
  });

  it("returns null for undefined when not required", () => {
    expect(validateString(undefined, "name")).toBeNull();
  });

  it("returns null for empty string when not required", () => {
    expect(validateString("", "name")).toBeNull();
  });

  it("rejects undefined when required", () => {
    const result = validateString(undefined, "name", { required: true });
    expect(result!.message).toContain("is required");
  });

  it("rejects empty string when required", () => {
    const result = validateString("", "name", { required: true });
    expect(result!.message).toContain("is required");
  });

  it("rejects non-string values", () => {
    const result = validateString(123, "name");
    expect(result!.message).toContain("must be a string");
  });

  it("rejects string exceeding maxLength", () => {
    const longStr = "a".repeat(2001);
    const result = validateString(longStr, "name", { maxLength: 2000 });
    expect(result!.message).toContain("must not exceed 2000");
  });

  it("allows string at exactly maxLength", () => {
    const str = "a".repeat(2000);
    expect(validateString(str, "name", { maxLength: 2000 })).toBeNull();
  });
});

describe("validateNumber", () => {
  it("returns null for a valid number", () => {
    expect(validateNumber(5, "days", { min: 1, max: 7 })).toBeNull();
  });

  it("returns null for undefined when not required", () => {
    expect(validateNumber(undefined, "days")).toBeNull();
  });

  it("rejects undefined when required", () => {
    const result = validateNumber(undefined, "days", { required: true });
    expect(result!.message).toContain("is required");
  });

  it("rejects NaN", () => {
    const result = validateNumber(Number.NaN, "days");
    expect(result!.message).toContain("must be a valid number");
  });

  it("rejects Infinity", () => {
    const result = validateNumber(Infinity, "days");
    expect(result!.message).toContain("must be a valid number");
  });

  it("rejects number below min", () => {
    const result = validateNumber(0, "days", { min: 1 });
    expect(result!.message).toContain("must be at least 1");
  });

  it("rejects number above max", () => {
    const result = validateNumber(8, "days", { max: 7 });
    expect(result!.message).toContain("must not exceed 7");
  });

  it("allows number at boundaries", () => {
    expect(validateNumber(1, "days", { min: 1, max: 7 })).toBeNull();
    expect(validateNumber(7, "days", { min: 1, max: 7 })).toBeNull();
  });

  it("coerces string numbers", () => {
    expect(validateNumber("5", "days", { min: 1, max: 7 })).toBeNull();
  });
});

describe("validateDateObject", () => {
  it("returns null for a valid date", () => {
    const date = { day: 15, month: 6, year: 2025 };
    expect(validateDateObject(date, "date")).toBeNull();
  });

  it("returns null for undefined when not required", () => {
    expect(validateDateObject(undefined, "date")).toBeNull();
  });

  it("rejects undefined when required", () => {
    const result = validateDateObject(undefined, "date", { required: true });
    expect(result!.message).toContain("is required");
  });

  it("rejects non-object values", () => {
    const result = validateDateObject("2025-06-15", "date");
    expect(result!.message).toContain("must be a date object");
  });

  it("rejects invalid day (0)", () => {
    const result = validateDateObject({ day: 0, month: 6, year: 2025 }, "date");
    expect(result!.message).toContain("day");
  });

  it("rejects invalid day (32)", () => {
    const result = validateDateObject({ day: 32, month: 6, year: 2025 }, "date");
    expect(result!.message).toContain("day");
  });

  it("rejects invalid month (0)", () => {
    const result = validateDateObject({ day: 1, month: 0, year: 2025 }, "date");
    expect(result!.message).toContain("month");
  });

  it("rejects invalid month (13)", () => {
    const result = validateDateObject({ day: 1, month: 13, year: 2025 }, "date");
    expect(result!.message).toContain("month");
  });

  it("rejects year before 2020", () => {
    const result = validateDateObject({ day: 1, month: 1, year: 2019 }, "date");
    expect(result!.message).toContain("year");
  });

  it("rejects year after 2100", () => {
    const result = validateDateObject({ day: 1, month: 1, year: 2101 }, "date");
    expect(result!.message).toContain("year");
  });
});

describe("validateActivity", () => {
  it("returns null for a valid activity", () => {
    const activity = { distance: 10000, moving_time: 3600, elapsed_time: 3700 };
    expect(validateActivity(activity, 0)).toBeNull();
  });

  it("returns null for activity with no optional fields", () => {
    expect(validateActivity({}, 0)).toBeNull();
  });

  it("rejects null", () => {
    const result = validateActivity(null, 0);
    expect(result!.message).toContain("Must be an object");
  });

  it("rejects non-object", () => {
    const result = validateActivity("string", 1);
    expect(result!.field).toBe("activities[1]");
  });

  it("rejects non-numeric distance", () => {
    const result = validateActivity({ distance: "10km" }, 0);
    expect(result!.field).toContain("distance");
    expect(result!.message).toContain("Must be a number");
  });

  it("rejects non-numeric moving_time", () => {
    const result = validateActivity({ moving_time: "01:00:00" }, 0);
    expect(result!.field).toContain("moving_time");
  });

  it("rejects non-numeric elapsed_time", () => {
    const result = validateActivity({ elapsed_time: true }, 0);
    expect(result!.field).toContain("elapsed_time");
  });
});

describe("collectErrors", () => {
  it("filters out null values", () => {
    const errors = collectErrors([null, { field: "a", message: "bad" }, null]);
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe("a");
  });

  it("returns empty array when all null", () => {
    expect(collectErrors([null, null, null])).toEqual([]);
  });
});

describe("estimatePayloadSize", () => {
  it("returns approximate byte size of JSON", () => {
    const body = { activities: [{ distance: 1000 }] };
    const size = estimatePayloadSize(body);
    expect(size).toBeGreaterThan(0);
    expect(size).toBe(Buffer.byteLength(JSON.stringify(body), "utf8"));
  });

  it("returns 0 for circular references", () => {
    const obj: { self?: unknown } = {};
    obj.self = obj;
    expect(estimatePayloadSize(obj)).toBe(0);
  });
});

describe("MAX_PAYLOAD_SIZE", () => {
  it("is 1MB", () => {
    expect(MAX_PAYLOAD_SIZE).toBe(1_000_000);
  });
});

describe("Strict calendar dates and training days", () => {
  it.each([
    { day: 31, month: 2, year: 2026 }, { day: 29, month: 2, year: 2026 },
    { day: 31, month: 4, year: 2026 }, { day: 1.5, month: 1, year: 2026 },
    { day: 1, month: 1.5, year: 2026 }, { day: 1, month: 1, year: 2026.5 },
    { day: Number.NaN, month: 1, year: 2026 }, { day: 1, month: Infinity, year: 2026 }, [],
  ])("rejects invalid calendar date %j", (date) => {
    expect(validateDateObject(date, "date")).not.toBeNull();
  });
  it("accepts leap days and optional dates", () => {
    expect(validateDateObject({ day: 29, month: 2, year: 2024 }, "date")).toBeNull();
    expect(validateDateObject(null, "date")).toBeNull();
  });
  it("requires whole training days without changing optional number handling", () => {
    expect(validateNumber(2.5, "days", { min: 1, max: 7, integer: true })).not.toBeNull();
    expect(validateNumber("3", "days", { min: 1, max: 7, integer: true })).toBeNull();
    expect(validateNumber(undefined, "days", { integer: true })).toBeNull();
  });
  it("counts UTF-8 bytes rather than characters", () => {
    const value = { text: "Zażółć 🏃" };
    expect(estimatePayloadSize(value)).toBe(Buffer.byteLength(JSON.stringify(value)));
    expect(estimatePayloadSize(value)).toBeGreaterThan(JSON.stringify(value).length);
  });
});
