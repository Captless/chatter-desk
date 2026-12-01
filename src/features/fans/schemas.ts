import { z } from "zod";

export const fanInputSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Enter a fan alias or internal identifier.")
    .max(80, "Keep the alias under 80 characters."),
  note: z.string().trim().max(500, "Keep notes under 500 characters.").nullable(),
});

export type FanInput = z.infer<typeof fanInputSchema>;
