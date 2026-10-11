import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createLogger } from "../../server/utils/logger";

describe("createLogger", () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "debug").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.NODE_ENV = originalEnv;
  });

  it("creates a logger with all methods", () => {
    const log = createLogger("test");
    expect(log.info).toBeTypeOf("function");
    expect(log.warn).toBeTypeOf("function");
    expect(log.error).toBeTypeOf("function");
    expect(log.debug).toBeTypeOf("function");
  });

  describe("in development mode", () => {
    beforeEach(() => {
      process.env.NODE_ENV = "development";
    });

    it("logs human-readable format with context", () => {
      const log = createLogger("strava-auth");
      log.info("Token refreshed");

      expect(console.log).toHaveBeenCalledOnce();
      const output = vi.mocked(console.log).mock.calls[0]![0];
      expect(output).toContain("[INFO]");
      expect(output).toContain("[strava-auth]");
      expect(output).toContain("Token refreshed");
    });

    it("includes data in dev format", () => {
      const log = createLogger("api");
      log.error("Failed", { statusCode: 500 });

      const output = vi.mocked(console.error).mock.calls[0]![0];
      expect(output).toContain("[ERROR]");
      expect(output).toContain("500");
    });

    it("debug logs in development", () => {
      const log = createLogger("test");
      log.debug("Debug message");

      expect(console.debug).toHaveBeenCalledOnce();
    });
  });

  describe("in production mode", () => {
    beforeEach(() => {
      process.env.NODE_ENV = "production";
    });

    it("outputs JSON format", () => {
      const log = createLogger("analyze");
      log.info("Processing");

      const output = vi.mocked(console.log).mock.calls[0]![0];
      const parsed = JSON.parse(output);
      expect(parsed.level).toBe("info");
      expect(parsed.message).toBe("Processing");
      expect(parsed.context).toBe("analyze");
      expect(parsed.timestamp).toBeDefined();
    });

    it("includes data in JSON", () => {
      const log = createLogger("api");
      log.error("Gemini API error", { message: "timeout", status: 500 });

      const output = vi.mocked(console.error).mock.calls[0]![0];
      const parsed = JSON.parse(output);
      expect(parsed.data).toEqual({ message: "timeout", status: 500 });
    });

    it("does not log debug in production", () => {
      const log = createLogger("test");
      log.debug("Should not appear");

      expect(console.debug).not.toHaveBeenCalled();
    });
  });

  it("warn uses console.warn", () => {
    const log = createLogger("test");
    log.warn("Watch out");
    expect(console.warn).toHaveBeenCalledOnce();
  });
});
