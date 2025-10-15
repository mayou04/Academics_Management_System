import express, { type Router, type Request, type Response } from "express";

import { validateRequest } from "@/utils/httpHandlers";
import {
  requestSchemas,
  findAll,
  findById,
  findByEmail,
  addUser,
  deleteUser,
  searchUsers,
  getOrCreateSession,
} from "@/users/user.service";

export const userRouter: Router = express.Router();

// Session endpoint for OAuth login
userRouter.post("/session", async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.replace("Bearer ", "") || "";

  if (!token) {
    return res.status(400).json({
      success: false,
      message: "Missing authorization token",
      data: null,
      statusCode: 400,
    });
  }

  const serviceResponse = await getOrCreateSession(token);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.get("/search", validateRequest(requestSchemas.search), async (req: Request, res: Response) => {
  const { type, value, name, major, gradTerm } = req.query;

  // Support both old format (name, major, gradTerm) and new format (type, value)
  const searchType = (type as string) || "name";
  const searchValue = (value as string) || (name as string);

  const serviceResponse = await searchUsers(
    searchType as string,
    searchValue as string,
    major as string,
    gradTerm as string,
  );
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.get("/email", validateRequest(requestSchemas.getByEmail), async (req: Request, res: Response) => {
  const { email } = req.query;
  const serviceResponse = await findByEmail(email as string);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.get("/", async (_req: Request, res: Response) => {
  const serviceResponse = await findAll();
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.get("/:id", validateRequest(requestSchemas.get), async (req: Request, res: Response) => {
  const id = req.params.id;
  const serviceResponse = await findById(id);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.post("/", validateRequest(requestSchemas.create), async (req: Request, res: Response) => {
  const result = await addUser(req.body);
  res.status(result.statusCode).json(result);
});

userRouter.delete("/:id", validateRequest(requestSchemas.delete), async (req: Request, res: Response) => {
  const id = req.params.id;
  const result = await deleteUser(id);
  res.status(result.statusCode).json(result);
});
