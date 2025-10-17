import { z } from "../../../types/zod-setup";
import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { createApiResponse } from "@/openapi/openapi.types";

export const scheduleRegistry = new OpenAPIRegistry();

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

scheduleRegistry.registerPath({
  method: "post",
  path: "/schedule/import",
  tags: ["Schedule"],
  request: {
    query: z.object({ semester: z.coerce.number() }),
  },
  responses: createApiResponse(ImportScheduleResponseSchema, "Import result"),
});
