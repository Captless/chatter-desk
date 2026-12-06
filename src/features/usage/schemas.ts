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
  usageType: z.literal("original"),
  scriptId: z.string().min(1, "Choose the script this use came from."),
  text: z.literal(""),
  note: z.literal(null),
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
