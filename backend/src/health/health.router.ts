import express, { type Request, type Response, type Router } from "express";
import { ApiResponse } from "@shared/apiResponse";
const healthRouter: Router = express.Router();

healthRouter.get("/", (_req: Request, res: Response) => {
  const apiResponse = ApiResponse.success("Service is healthy", { status: "ok" });
  res.status(apiResponse.statusCode).json(apiResponse);
});

export default healthRouter;
