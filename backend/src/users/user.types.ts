import { z } from "zod";
import { extendZodWithOpenApi, OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { createApiResponse, openAPIRequestBody } from "@/docs/openApi.types";
import { UserRole } from "@/types/enums";

extendZodWithOpenApi(z);

/** Defines the different types of users in the system. */

export type User = z.infer<typeof UserSchema>;
export const UserSchema = z.object({
  id: z.string(),
  SBU_ID: z.number(),
  name: z.string(),
  email: z.string().email(),
  picture: z.string().optional(),
  role: z.nativeEnum(UserRole),
  major: z.string().optional(),
  graduationTerm: z.string().optional().nullable(),
  academicRecord: z.any().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const GetUserSchema = z.object({
  params: z.object({ id: z.string() }),
});

export const userRegistry = new OpenAPIRegistry();
userRegistry.register("User", UserSchema);

// OpenAPI path registrations for user endpoints
userRegistry.registerPath({
  method: "get",
  path: "/users",
  tags: ["User"],
  responses: createApiResponse(z.array(UserSchema), "Success"),
});

userRegistry.registerPath({
  method: "get",
  path: "/users/search",
  tags: ["User"],
  request: {
    query: z.object({
      name: z.string().optional(),
      major: z.string().optional(),
      gradTerm: z.string().optional(),
    }),
  },
  responses: createApiResponse(z.array(UserSchema), "Success"),
});

userRegistry.registerPath({
  method: "get",
  path: "/users/{id}",
  tags: ["User"],
  request: { params: GetUserSchema.shape.params },
  responses: createApiResponse(UserSchema, "Success"),
});

userRegistry.registerPath({
  method: "post",
  path: "/users",
  tags: ["User"],
  request: openAPIRequestBody(UserSchema),
  responses: createApiResponse(UserSchema, "User created"),
});

userRegistry.registerPath({
  method: "delete",
  path: "/users/{id}",
  tags: ["User"],
  request: { params: GetUserSchema.shape.params },
  responses: createApiResponse(z.object({ success: z.boolean() }), "User deleted"),
});
