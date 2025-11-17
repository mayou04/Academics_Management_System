module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/src/**/*.test.ts"],
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: "tsconfig.test.json",
      },
    ],
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@app-types$": "<rootDir>/../types/index.ts",
    "^@app-types/enums$": "<rootDir>/../types/enums.ts",
    "^@shared/(.*)$": "<rootDir>/../shared/$1",
  },
  // globals: {
  //   "ts-jest": {
  //     tsconfig: "tsconfig.test.json",
  //   },
  // },
};
