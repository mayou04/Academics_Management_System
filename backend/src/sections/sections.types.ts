import { z } from "zod";
import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { createApiResponse, openAPIRequestBody } from "@/openapi/openapi.types";

export const sectionsRegistry = new OpenAPIRegistry();

export const PatchCapacityBodySchema = z.object({ capacity: z.number().int().min(0) });

sectionsRegistry.registerPath({
  method: "patch",
  path: "/sections/{id}/capacity",
  tags: ["Sections"],
  request: {
    params: z.object({ id: z.number().int() }),
    ...openAPIRequestBody(PatchCapacityBodySchema),
  },
  responses: createApiResponse(
    z.object({ success: z.boolean(), message: z.string(), data: z.any().optional(), statusCode: z.number() }),
    "Capacity updated",
  ),
});
