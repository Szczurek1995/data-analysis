import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readLegacyData } from "~/services/firebase/legacy-migration";

const source = (path: string) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

describe("Application language", () => {
  it("uses English for page metadata, date formatting and the calendar", () => {
    expect(source("nuxt.config.ts")).toContain('lang: "en"');
    expect(source("app/components/ui/calendar/Calendar.vue")).toContain('locale: "en-GB"');
    expect(source("app/utils/analysis/analysis-presentation.ts")).toContain("toLocaleString('en-GB',");
    expect(source("app/components/activities/ActivitiesTable.vue")).toContain("formatActivityDate(act.start_date)");
    const calendar = source("app/components/activities/calendar/ActivityCalendarPanel.vue");
    expect(calendar).toContain("new Intl.DateTimeFormat('en-GB', { weekday:");
    expect(calendar).toContain("new Intl.DateTimeFormat('en-GB', { hour:");
    expect(calendar).toContain("dateFormatter.format(selectedDate.value.toDate(timeZone))");
    expect(calendar).toContain("timeFormatter.format(date)");
    expect(calendar).toContain('locale="en-GB"');
    for (const path of ["app/components/activities/ActivitiesTable.vue", "app/components/activities/calendar/ActivitiesCalendar.vue"]) {
      expect(source(path)).not.toContain("pl-PL");
    }
  });
  it("keeps both providers' output Polish and marks its rendered content with the correct language", () => {
    expect(source("server/utils/analysis-prompt.ts")).toContain("Odpowiadaj wyłącznie po polsku.");
    expect(source("app/components/analysis/AnalysisContent.vue")).toContain('lang="pl"');
    expect(source("app/utils/analysis/analysis-html.ts")).toContain("sanitizeHtml(html)");
  });
  it("uses English messages when rejecting corrupt legacy records", () => {
    expect(() => readLegacyData({ getItem: () => "{}" })).toThrow("Invalid local history format.");
    expect(() => readLegacyData({ getItem: (key) => key === "strava_activities" ? "[{}]" : "[]" })).toThrow("Local activities contain invalid data.");
    expect(() => readLegacyData({ getItem: (key) => key === "strava_analysis_history" ? "[{}]" : "[]" })).toThrow("Local analysis history contains invalid data.");
  });
});
