/**
 * Lightweight server-side validation utility.
 * Provides schema-like validation without external dependencies.
 */

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: ValidationError[];
}

/**
 * Validates that a value is a non-empty array with a maximum length.
 */
export function validateArray(
  value: unknown,
  field: string,
  options: { maxLength?: number; minLength?: number } = {}
): ValidationError | null {
  const { maxLength = 500, minLength = 1 } = options;

  if (!Array.isArray(value)) {
    return { field, message: `${field} must be an array` };
  }

  if (value.length < minLength) {
    return { field, message: `${field} must contain at least ${minLength} item(s)` };
  }

  if (value.length > maxLength) {
    return { field, message: `${field} must not exceed ${maxLength} items` };
  }

  return null;
}

/**
 * Validates that a value is a string within length bounds.
 */
export function validateString(
  value: unknown,
  field: string,
  options: { maxLength?: number; required?: boolean } = {}
): ValidationError | null {
  const { maxLength = 2000, required = false } = options;

  if (value === undefined || value === null || value === "") {
    if (required) {
      return { field, message: `${field} is required` };
    }
    return null; // Optional field, no value is fine
  }

  if (typeof value !== "string") {
    return { field, message: `${field} must be a string` };
  }

  if (value.length > maxLength) {
    return { field, message: `${field} must not exceed ${maxLength} characters` };
  }

  return null;
}

/**
 * Validates that a value is a number within bounds.
 */
export function validateNumber(
  value: unknown,
  field: string,
  options: { min?: number; max?: number; required?: boolean; integer?: boolean } = {}
): ValidationError | null {
  const { min, max, required = false } = options;

  if (value === undefined || value === null) {
    if (required) {
      return { field, message: `${field} is required` };
    }
    return null;
  }

  const num = Number(value);
  if (!Number.isFinite(num)) {
    return { field, message: `${field} must be a valid number` };
  }

  if (options.integer && !Number.isSafeInteger(num)) {
    return { field, message: `${field} must be a whole number` };
  }

  if (min !== undefined && num < min) {
    return { field, message: `${field} must be at least ${min}` };
  }

  if (max !== undefined && num > max) {
    return { field, message: `${field} must not exceed ${max}` };
  }

  return null;
}

/**
 * Validates a date object structure (from calendar picker).
 */
export function validateDateObject(
  value: unknown,
  field: string,
  options: { required?: boolean } = {}
): ValidationError | null {
  const { required = false } = options;

  if (value === undefined || value === null) {
    if (required) {
      return { field, message: `${field} is required` };
    }
    return null;
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    return { field, message: `${field} must be a date object` };
  }

  const date = value as Record<string, unknown>;

  if (typeof date.day !== "number" || !Number.isSafeInteger(date.day) || date.day < 1 || date.day > 31) {
    return { field, message: `${field}.day must be a number between 1 and 31` };
  }

  if (typeof date.month !== "number" || !Number.isSafeInteger(date.month) || date.month < 1 || date.month > 12) {
    return { field, message: `${field}.month must be a number between 1 and 12` };
  }

  if (typeof date.year !== "number" || !Number.isSafeInteger(date.year) || date.year < 2020 || date.year > 2100) {
    return { field, message: `${field}.year must be a number between 2020 and 2100` };
  }

  const calendarDate = new Date(Date.UTC(date.year, date.month - 1, date.day));
  if (calendarDate.getUTCFullYear() !== date.year || calendarDate.getUTCMonth() !== date.month - 1 || calendarDate.getUTCDate() !== date.day) {
    return { field, message: `${field} must be a valid calendar date` };
  }
  return null;
}

/**
 * Validates a Strava activity object has the expected shape.
 */
export function validateActivity(
  value: unknown,
  index: number
): ValidationError | null {
  if (typeof value !== "object" || value === null) {
    return { field: `activities[${index}]`, message: "Must be an object" };
  }

  const activity = value as Record<string, unknown>;

  // distance must be a number
  if (activity.distance !== undefined && typeof activity.distance !== "number") {
    return {
      field: `activities[${index}].distance`,
      message: "Must be a number",
    };
  }

  // moving_time must be a number
  if (activity.moving_time !== undefined && typeof activity.moving_time !== "number") {
    return {
      field: `activities[${index}].moving_time`,
      message: "Must be a number",
    };
  }

  // elapsed_time must be a number
  if (activity.elapsed_time !== undefined && typeof activity.elapsed_time !== "number") {
    return {
      field: `activities[${index}].elapsed_time`,
      message: "Must be a number",
    };
  }

  return null;
}

/**
 * Collects all validation errors and returns a result.
 */
export function collectErrors(errors: (ValidationError | null)[]): ValidationError[] {
  return errors.filter((e): e is ValidationError => e !== null);
}

/**
 * Estimates the JSON payload size in bytes (approximate).
 */
export function estimatePayloadSize(body: unknown): number {
  try {
    return Buffer.byteLength(JSON.stringify(body), "utf8");
  } catch {
    return 0;
  }
}

/** Maximum allowed payload size (1MB) */
export const MAX_PAYLOAD_SIZE = 1_000_000;
