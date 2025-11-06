module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/src/users/**/*.test.ts"],
  transform: {
    "^.+\\.tsx?$": "ts-jest",
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@app-types/(.*)$": "<rootDir>/types/$1",
    "^@app-types/(.*)$": "<rootDir>/../types/$1",
  },
  globals: {
    "ts-jest": {
      tsconfig: "tsconfig.json",
    },
  },
};
