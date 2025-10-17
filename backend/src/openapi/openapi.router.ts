import express, { type Request, type Response, type Router } from "express";
import swaggerUi from "swagger-ui-express";

import { generateOpenAPIDocument } from "@/utils/openApiDoc";

const openapiRouter: Router = express.Router();
const openAPIDocument = generateOpenAPIDocument();

openapiRouter.use("/", swaggerUi.serve, swaggerUi.setup(openAPIDocument));

openapiRouter.get("/swagger.json", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "application/json");
  res.send(openAPIDocument);
});

export default openapiRouter;
