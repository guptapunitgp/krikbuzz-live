import { z } from "zod";
export const languages = [
  "English",
  "Hindi",
  "Hinglish",
  "Tamil",
  "Telugu",
  "Kannada",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Malayalam",
  "Odia",
] as const;
export const buckets = ["0-5", "6-10", "11+"] as const;
export const pick = z.object({
  innings: z.int().min(1).max(2),
  over: z.int().positive(),
  bucket: z.enum(buckets),
});
export const modes = [
  "Wickets only",
  "Important milestones",
  "End of over",
  "Match results",
  "Periodic",
  "All",
  "Boundaries",
  "Match start",
] as const;
