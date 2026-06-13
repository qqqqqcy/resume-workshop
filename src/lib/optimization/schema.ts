import { z } from "zod";
import { looseString } from "@/lib/prompts/coerce";

export const optimizationDiffSchema = z.object({
  diffs: z.array(
    z.object({
      path: looseString,
      after: z.unknown(),
      reason: looseString,
    })
  ),
});

export type OptimizationDiffResult = z.infer<typeof optimizationDiffSchema>;
