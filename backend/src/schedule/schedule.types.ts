import { z } from "zod";

export const ImportScheduleResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z
    .object({
      total: z.number(),
      upserted: z.number(),
      updated: z.number(),
      errors: z.array(z.string()),
    })
    .optional(),
  statusCode: z.number(),
});
