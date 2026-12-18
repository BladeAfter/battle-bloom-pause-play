import { expect, it } from "vitest";
import { telegramAnnouncementSchema, telegramPreferencesSchema } from "../lib/telegram-messages";
it("accepts only the approved announcement categories", () => {
  const input = { message: "Aviso", scheduledAt: "2026-12-18T20:00:00Z" };
  expect(telegramAnnouncementSchema.safeParse({ ...input, category: "news" }).success).toBe(true);
  expect(telegramAnnouncementSchema.safeParse({ ...input, category: "events" }).success).toBe(true);
  expect(telegramAnnouncementSchema.safeParse({ ...input, category: "cultivation" }).success).toBe(false);
});
it("requires explicit choices for both subscriptions", () => {
  expect(telegramPreferencesSchema.safeParse({ announcements: true }).success).toBe(false);
  expect(telegramPreferencesSchema.parse({ announcements: false, reminders: false })).toEqual({ announcements: false, reminders: false });
});