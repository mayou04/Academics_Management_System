import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { setupDB, SetupDBOptions } from "@/db/_setupDB";

let mongoServer: MongoMemoryServer;

export async function setupTestDB(options: SetupDBOptions) {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri(), { dbName: "test" });
  await setupDB(options);
}

export async function teardownDB() {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
}
