/**
 * Structured server-side logger.
 * Outputs JSON-formatted log entries for production observability.
 * In development, outputs human-readable format.
 */

type LogLevel = "info" | "warn" | "error" | "debug";

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: string;
  data?: Record<string, unknown>;
}

function formatLog(entry: LogEntry): string {
  const isDev = process.env.NODE_ENV !== "production";

  if (isDev) {
    const prefix = `[${entry.level.toUpperCase()}]`;
    const ctx = entry.context ? ` [${entry.context}]` : "";
    const data = entry.data ? ` ${JSON.stringify(entry.data)}` : "";
    return `${prefix}${ctx} ${entry.message}${data}`;
  }

  return JSON.stringify(entry);
}

function createLogEntry(
  level: LogLevel,
  message: string,
  context?: string,
  data?: Record<string, unknown>
): LogEntry {
  return {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(context && { context }),
    ...(data && { data }),
  };
}

/**
 * Creates a scoped logger instance with a fixed context name.
 *
 * @example
 * const log = createLogger("strava-auth");
 * log.error("Token exchange failed", { statusCode: 401 });
 */
export function createLogger(context: string) {
  return {
    info(message: string, data?: Record<string, unknown>) {
      const entry = createLogEntry("info", message, context, data);
      console.log(formatLog(entry));
    },

    warn(message: string, data?: Record<string, unknown>) {
      const entry = createLogEntry("warn", message, context, data);
      console.warn(formatLog(entry));
    },

    error(message: string, data?: Record<string, unknown>) {
      const entry = createLogEntry("error", message, context, data);
      console.error(formatLog(entry));
    },

    debug(message: string, data?: Record<string, unknown>) {
      if (process.env.NODE_ENV !== "production") {
        const entry = createLogEntry("debug", message, context, data);
        console.debug(formatLog(entry));
      }
    },
  };
}
