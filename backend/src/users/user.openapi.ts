// import { z } from "zod";
// import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
//
// import { createApiResponse, openAPIRequestBody } from "@/openapi/openapi.types";
// import { UserZodSchema } from "@app-types";
//
// // TODO: make more request schemas for Zod?
// export const GetUserZodSchema = z.object({
//   params: z.object({ id: z.string() }),
// });
//
// export const userRegistry = new OpenAPIRegistry();
//
// try {
//   userRegistry.register("User", UserZodSchema);
// } catch (e) {
//   console.warn("Skipping User schema from OpenAPI", e);
// }
//
// // OpenAPI path registrations for user endpoints
// userRegistry.registerPath({
//   method: "get",
//   path: "/users",
//   tags: ["User"],
//   responses: createApiResponse(z.array(UserZodSchema), "Success"),
// });
//
// userRegistry.registerPath({
//   method: "get",
//   path: "/users/search",
//   tags: ["User"],
//   request: {
//     query: z.object({
//       name: z.string().optional(),
//       major: z.string().optional(),
//       gradTerm: z.string().optional(),
//     }),
//   },
//   responses: createApiResponse(z.array(UserZodSchema), "Success"),
// });
//
// userRegistry.registerPath({
//   method: "get",
//   path: "/users/{id}",
//   tags: ["User"],
//   request: { params: GetUserZodSchema.shape.params },
//   responses: createApiResponse(UserZodSchema, "Success"),
// });
//
// userRegistry.registerPath({
//   method: "post",
//   path: "/users",
//   tags: ["User"],
//   request: openAPIRequestBody(UserZodSchema),
//   responses: createApiResponse(UserZodSchema, "User created"),
// });
//
// userRegistry.registerPath({
//   method: "delete",
//   path: "/users/{id}",
//   tags: ["User"],
//   request: { params: GetUserZodSchema.shape.params },
//   responses: createApiResponse(z.object({ success: z.boolean() }), "User deleted"),
// });
