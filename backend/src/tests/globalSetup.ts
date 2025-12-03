import { MongoMemoryServer } from "mongodb-memory-server";

let mongoServer: MongoMemoryServer;

export default async function globalSetup() {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  (global as any).__MONGOINSTANCE = mongoServer;
  process.env.MONGO_TEST_URI = uri;

  console.log("\nMongoDB Memory Server started");

  // Return teardown function for Vitest
  return async () => {
    await mongoServer?.stop();
    console.log("MongoDB Memory Server stopped");
  };
}
