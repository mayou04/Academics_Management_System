import express, { type Request, type Response, type Router } from "express";
import { ServiceResponse } from "@/utils/serviceResponse";

const healthRouter: Router = express.Router();

healthRouter.get("/", (_req: Request, res: Response) => {
  const serviceResponse = ServiceResponse.success("Service is healthy", { status: "ok" });
  res.status(serviceResponse.statusCode).json(serviceResponse);
});

export default healthRouter;
