export default async function globalTeardown() {
  const instance = (global as any).__MONGOINSTANCE;
  await instance?.stop();
  console.log("MongoDB Memory Server stopped");
}
