import mongoose from "mongoose";
import pino from "pino";
import env from "@/utils/env";

import { ensureAcademicCollections } from "@/db/academic.schema";
import { ensureCourseCollections } from "@/db/course.schema";
import { PlanModel } from "@/db/plan.schema";
import { SemesterModel } from "@/db/semester.schema";
import { UserModel } from "@/db/user.schema";
import { RequisiteModel } from "@/db/requisite.schema";

const logger = pino();
const { DB_HOST, DB_PORT, DB_NAME } = env;

const uri = `mongodb://${DB_HOST}:${DB_PORT}/${DB_NAME}`;

export const initMongoose = async () => {
  try {
    await mongoose.connect(uri);
    logger.info(`Connected to MongoDB at ${uri}`);
  } catch (err) {
    logger.fatal({ err }, `Failed to connect to MongoDB at ${uri}`);
    process.exit(1);
  }

  // ensures all collections are initialized
  await ensureAcademicCollections();
  await ensureCourseCollections();
  await PlanModel.createCollection();
  await RequisiteModel.createCollection();
  await SemesterModel.createCollection();
  await UserModel.createCollection();
  logger.info("Ensured MongoDB collections");
};
