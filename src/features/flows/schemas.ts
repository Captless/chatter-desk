import { z } from "zod";

const flowName = z
  .string()
  .trim()
  .min(1, "Enter a name for the flow.")
  .max(80, "Keep the flow name under 80 characters.");

const flowDescription = z
  .string()
  .trim()
  .max(500, "Keep the description under 500 characters.")
  .nullable();

export const flowInputSchema = z.object({
  name: flowName,
  description: flowDescription,
});

export type FlowInput = z.infer<typeof flowInputSchema>;

export const flowStepInputSchema = z.object({
  scriptId: z.string().min(1, "Choose a script for this step."),
  instruction: z
    .string()
    .trim()
    .max(300, "Keep the instruction under 300 characters.")
    .nullable(),
});

export type FlowStepInput = z.infer<typeof flowStepInputSchema>;
