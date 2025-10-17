// import { z } from "zod";
// import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
//
// export const importRegistry = new OpenAPIRegistry();
//
// // --- Request/Response Schemas ---
//
// export const ImportResponseSchema = z
//   .object({
//     success: z.boolean(),
//     message: z.string(),
//     imported: z.number(),
//     errors: z.array(z.string()).optional(),
//   })
//   .openapi("ImportResponse");
//
// try {
//   importRegistry.register("ImportResponse", ImportResponseSchema);
// } catch (e) {
//   console.warn("Skipping ImportResponse schema from OpenAPI", e);
// }
//
// // --- OpenAPI Registration ---
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/users",
//   summary: "Import users from YAML file",
//   description: "Parses and imports users (students, instructors, advisors, registrars) from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Users imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/academic-calendar",
//   summary: "Import academic calendar from YAML file",
//   description: "Parses and imports semester dates and academic calendar from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Academic calendar imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/graduation-requirements",
//   summary: "Import graduation requirements from YAML file",
//   description: "Parses and imports university-level graduation requirements from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Graduation requirements imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/rooms",
//   summary: "Import room capacities from YAML file",
//   description: "Parses and imports room locations and capacities from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Rooms imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
