import mongoose from "mongoose";
import { setupDatabase, type SetupDBOptions } from "../db/db";

export async function setupTestDatabase(options: SetupDBOptions) {
  await setupDatabase(options, false);
}

// drops the data/collections only
export async function clearDatabase() {
  const collections = mongoose.connection.collections;

  for (const key in collections) {
    await collections[key].deleteMany({});
  }
}
