import { z } from "zod";
import express, { type Router, type Request, type Response } from "express";

import { validateRequest } from "@/utils/httpHandlers";
import { getAllUsers, createUser, deleteUser, updateUser } from "@/users/user.repository";
import { findAll, findById, findByEmail, addUser } from "@/users/user.service";

export const requestSchemas = {
  create: z.object({
    body: z.object({
      name: z.string(),
      email: z.string().email(),
      role: z.string(),
    }),
  }),
  update: z.object({
    params: z.object({ id: z.string() }),
    body: z
      .object({
        name: z.string(),
        email: z.string().email(),
        role: z.string(),
      })
      .partial(),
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
    query: z.object({
      name: z.string().optional(),
      major: z.string().optional(),
      gradTerm: z.string().optional(),
    }),
  }),
  session: z.object({
    headers: z.object({
      authorization: z.string(),
    }),
  }),
};

export const userRouter: Router = express.Router();

// TODO: Consider consolidating user search endpoints into a single flexible GET or POST route that accepts search parameters in the body or query, instead of maintaining multiple similar routes.
userRouter.get("/", async (_req: Request, res: Response) => {
  const serviceResponse = await findAll();
  res.status(serviceResponse.statusCode).send(serviceResponse);
});
userRouter.get("/search", validateRequest(requestSchemas.search), async (req: Request, res: Response) => {
  const { name, major, gradTerm } = req.query;
  const serviceResponse = await searchUsers(name as string, major as string, gradTerm as string);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.get("/email", validateRequest(requestSchemas.getByEmail), async (req: Request, res: Response) => {
  const { email } = req.query;
  const serviceResponse = await findByEmail(email as string);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

userRouter.get("/:id", validateRequest(requestSchemas.get), async (req: Request, res: Response) => {
  const id = req.params.id;
  const serviceResponse = await findById(id);
  res.status(serviceResponse.statusCode).send(serviceResponse);
});

// TODO: For batch user creation, prefer uploading a users.yaml file to the backend and processing it server-side, rather than exposing a generic POST /users route for individual creation.
userRouter.post("/", validateRequest(requestSchemas.create), async (req: Request, res: Response) => {
  const result = await addUser(req.body);
  res.status(result.statusCode).json(result);
});

userRouter.delete("/:id", validateRequest(requestSchemas.delete), async (req: Request, res: Response) => {
  const id = req.params.id;
  const result = await deleteUser(id);
  res.status(result.statusCode).json(result);
});
