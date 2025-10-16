import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { updateCapacity } from "@/sections/sections.service";

export const sectionsRouter: Router = express.Router();

const patchCapacitySchema = z.object({
  params: z.object({ id: z.coerce.number().int() }),
  body: z.object({ capacity: z.coerce.number().int().min(0) }),
  query: z.object({}),
});

sectionsRouter.patch(
  "/:id/capacity",
  (req, res, next) => validateRequest(patchCapacitySchema)(req, res, next),
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const { capacity } = req.body as { capacity: number };
    const result = await updateCapacity(id, capacity);
    res.status(result.statusCode).json(result);
  },
);
