import { z } from "zod";
import express, { type Router, type Request, type Response } from "express";
import { validateRequest } from "@/utils/httpHandlers";
import { ApiResponse } from "@shared/apiResponse";
import { getUsers, createUser, deleteUser } from "@/users/user.repository";
import { exportUserYamlBySbuId } from "@/users/user.repository";
import { BaseUserZodSchema } from "@app-types";

export const requestSchemas = {
  update: z.object({
    params: z.object({ id: z.string() }),
    body: BaseUserZodSchema.partial(),
  }),
  get: z.object({
    params: z.object({ id: z.string() }),
  }),
  getByEmail: z.object({
    query: z.object({ email: z.string().email() }),
  }),
  delete: z.object({
    params: z.object({ id: z.string() }),
  }),
  search: z.object({
    query: BaseUserZodSchema.partial().extend({
      skip: z.string().optional(),
      limit: z.string().optional(),
      populate: z.string().optional(),
    }),
  }),
  session: z.object({
    headers: z.object({
      authorization: z.string(),
    }),
  }),
};

const userRouter: Router = express.Router();

// Register export route as /api/users/export/:sbuId (mounted at /api/users)
userRouter.get("/export/:sbuId", async (req, res) => {
  const sbuId = Number(req.params.sbuId);
  if (!Number.isFinite(sbuId) || sbuId <= 0) {
    return res.status(400).send("Invalid SBU_ID");
  }
  try {
    const yaml = await exportUserYamlBySbuId(sbuId);
    if (!yaml) return res.status(404).send("User not found");
    res.setHeader("Content-Type", "text/yaml");
    res.setHeader("Content-Disposition", `attachment; filename=user-${sbuId}.yaml`);
    res.send(yaml);
  } catch (err) {
    res.status(500).send("Failed to export user");
  }
});

// Consolidated GET /users endpoint with flexible query filtering
userRouter.get("/", async (req: Request, res: Response) => {
  // Accepts query params: id, SBU_ID, name, email, role, skip, limit
  const { id, SBU_ID, name, email, role, skip, limit } = req.query;
  const filter: Record<string, unknown> = {};
  if (id) filter.id = id;
  if (SBU_ID) filter.SBU_ID = Number(SBU_ID);
  if (name) filter.name = name;
  if (email) filter.email = email;
  if (role) filter.role = isNaN(Number(role as string)) ? role : Number(role);

  const options: { skip?: number; limit?: number } = {};
  if (skip) options.skip = Number(skip);
  if (limit) options.limit = Number(limit);
  try {
    const users = await getUsers(filter, options);
    const response = ApiResponse.success("Users fetched successfully", users);
    res.status(response.statusCode).json(response);
  } catch (err) {
    console.error("Error in GET /users:", err);
    const response = ApiResponse.fail("Failed to fetch users", 500, { error: [(err as Error).message] });
    res.status(response.statusCode).json(response);
  }
});

// TODO: For batch user creation, prefer uploading a users.yaml file to the backend and processing it server-side, rather than exposing a generic POST /users route for individual creation.
userRouter.post(
  "/",
  /* validateRequest(requestSchemas.create), */ async (req: Request, res: Response) => {
    try {
      const user = await createUser(req.body);
      const response = ApiResponse.success("User created successfully", user, 201);
      res.status(response.statusCode).json(response);
    } catch (err) {
      const response = ApiResponse.fail("Failed to create user", 400, { error: [(err as Error).message] });
      res.status(response.statusCode).json(response);
    }
  },
);

userRouter.delete("/:id", validateRequest(requestSchemas.delete), async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const user = await deleteUser(id);
    if (!user) {
      const response = ApiResponse.fail("User not found", 404);
      res.status(response.statusCode).json(response);
    } else {
      const response = ApiResponse.success("User deleted successfully", user);
      res.status(response.statusCode).json(response);
    }
  } catch (err) {
    const response = ApiResponse.fail("Failed to delete user", 500, { error: [(err as Error).message] });
    res.status(response.statusCode).json(response);
  }
});

// Compatibility: support legacy GET /users/search?type=...&value=... (frontend uses this)
userRouter.get("/search", async (req: Request, res: Response) => {
  try {
    const type = (req.query.type as string) || (req.query.name as string) || "name";
    const value = (req.query.value as string) || (req.query.name as string) || "";
    const skip = req.query.skip ? Number(req.query.skip) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const roleQuery = (req.query.role as string) || undefined;

    // Delegate to repository getUsers which supports advanced search via options.
    // By default return all users; if role query param is provided, filter by that role.
    const filter: Record<string, unknown> = {};
    if (roleQuery && roleQuery !== "all") {
      // allow string roles (e.g., 'Student', 'Instructor') or numeric values
      filter.role = isNaN(Number(roleQuery)) ? roleQuery : Number(roleQuery);
    }

    const users = await getUsers(filter, { searchType: type, searchValue: value, skip, limit });
    const response = ApiResponse.success("Users fetched successfully", users);
    res.status(response.statusCode).json(response);
  } catch (err) {
    console.error("[User Search] Error:", err);
    const response = ApiResponse.fail("Failed to search users", 500, { error: [(err as Error).message] });
    res.status(response.statusCode).json(response);
  }
});

// Support lookup by email: GET /users/email?email=...
userRouter.get("/email", validateRequest(requestSchemas.getByEmail), async (req: Request, res: Response) => {
  try {
    const email = (req.query.email as string) || "";
    const users = await getUsers({ email }, { limit: 1 });
    if (!users || users.length === 0) {
      const response = ApiResponse.fail("User not found", 404);
      return res.status(response.statusCode).json(response);
    }
    const response = ApiResponse.success("User fetched successfully", users[0]);
    res.status(response.statusCode).json(response);
  } catch (err) {
    const response = ApiResponse.fail("Failed to fetch user by email", 500, { error: [(err as Error).message] });
    res.status(response.statusCode).json(response);
  }
});

// Support lookup by SBU_ID (legacy frontend navigates to /profile/:SBU_ID)
userRouter.get("/:userId", async (req: Request, res: Response) => {
  try {
    const raw = req.params.userId;
    const sbu = Number(raw);
    if (!Number.isFinite(sbu) || sbu <= 0) {
      const response = ApiResponse.fail("Invalid SBU_ID", 400);
      return res.status(response.statusCode).json(response);
    }
    const users = await getUsers({ SBU_ID: sbu }, { limit: 1 });
    if (!users || users.length === 0) {
      const response = ApiResponse.fail("User not found", 404);
      return res.status(response.statusCode).json(response);
    }
    const response = ApiResponse.success("User fetched successfully", users[0]);
    res.status(response.statusCode).json(response);
  } catch (err) {
    const response = ApiResponse.fail("Failed to fetch user", 500, { error: [(err as Error).message] });
    res.status(response.statusCode).json(response);
  }
});

export default userRouter;
