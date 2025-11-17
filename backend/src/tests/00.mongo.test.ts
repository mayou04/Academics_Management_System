// @ts-expect-error: No types for @jest/globals ESM import
import { jest } from "@jest/globals";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

jest.setTimeout(30000); // allow up to 30s for MongoDB binary download

describe("MongoMemoryServer prerequisite", () => {
  it("should start and stop quickly", async () => {
    const mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri(), { dbName: "test" });
    await mongoose.disconnect();
    await mongoServer.stop();
  });
});
