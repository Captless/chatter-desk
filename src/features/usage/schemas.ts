import { z } from "zod";

export const recordUsageInputSchema = z.object({
  fan: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("existing"), fanId: z.string().min(1) }),
    z.object({
      kind: z.literal("new"),
      displayName: z
        .string()
        .trim()
        .min(1, "Enter a fan alias for this record.")
        .max(80, "Keep the alias under 80 characters."),
    }),
  ]),
  usageType: z.enum(["original", "edited", "custom"]),
  scriptId: z.string().min(1).nullable(),
  text: z.string().max(20_000, "Keep the used text under 20,000 characters."),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").nullable(),
});

export type RecordUsageInput = z.infer<typeof recordUsageInputSchema>;

export const recordUsageForFansInputSchema = recordUsageInputSchema
  .omit({ fan: true })
  .extend({
    fans: z
      .array(recordUsageInputSchema.shape.fan)
      .min(1, "Add at least one fan to this record."),
  });

export type RecordUsageForFansInput = z.infer<typeof recordUsageForFansInputSchema>;
