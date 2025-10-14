import { z } from "zod";
import { extendZodWithOpenApi, OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { createApiResponse } from "@/docs/openApi.types";

extendZodWithOpenApi(z);

export const ImportResultSchema = z.object({
  imported: z.number().optional(),
  message: z.string().optional(),
});

export const ImportRequestSchema = z.object({
  body: z.object({
    yamlContent: z.string(),
  }),
});

export const importRegistry = new OpenAPIRegistry();

// OpenAPI path registrations for import endpoints
importRegistry.registerPath({
  method: "post",
  path: "/import/users",
  tags: ["Import"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            yamlContent: z.string().describe("YAML content of users file"),
          }),
        },
      },
    },
  },
  responses: createApiResponse(ImportResultSchema, "Users imported successfully"),
});

importRegistry.registerPath({
  method: "post",
  path: "/import/academic-calendar",
  tags: ["Import"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            yamlContent: z.string().describe("YAML content of academic calendar file"),
          }),
        },
      },
    },
  },
  responses: createApiResponse(ImportResultSchema, "Academic calendar imported successfully"),
});

importRegistry.registerPath({
  method: "post",
  path: "/import/graduation-requirements",
  tags: ["Import"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            yamlContent: z.string().describe("YAML content of graduation requirements file"),
          }),
        },
      },
    },
  },
  responses: createApiResponse(ImportResultSchema, "Graduation requirements imported successfully"),
});

importRegistry.registerPath({
  method: "post",
  path: "/import/rooms",
  tags: ["Import"],
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            yamlContent: z.string().describe("YAML content of rooms file"),
          }),
        },
      },
    },
  },
  responses: createApiResponse(ImportResultSchema, "Rooms imported successfully"),
});
