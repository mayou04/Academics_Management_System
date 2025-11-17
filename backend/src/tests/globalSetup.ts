import { MongoMemoryServer } from "mongodb-memory-server";

export default async function globalSetup() {
  const mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  (global as any).__MONGOINSTANCE = mongoServer;
  process.env.MONGO_TEST_URI = uri;

  console.log("\nMongoDB Memory Server started");
}
