import mongoose from "mongoose";

beforeAll(async () => {
  const uri = process.env.MONGO_TEST_URI;
  if (!uri) {
    throw new Error("MONGO_TEST_URI not set - globalSetup may have failed");
  }

  await mongoose.connect(uri, { dbName: "test" });
});

afterAll(async () => {
  await mongoose.connection.close();
});
