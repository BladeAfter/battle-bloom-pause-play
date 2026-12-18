import { z } from "zod";

export const telegramPreferencesSchema = z.object({ announcements: z.boolean(), reminders: z.boolean() });
export const telegramAnnouncementSchema = z.object({
  message: z.string().trim().min(1).max(3500),
  category: z.enum(["news", "events"]),
  scheduledAt: z.string().datetime({ offset: true }),
});