module.exports = {
    testEnvironment: "node",
    modulePathIgnorePatterns: ["<rootDir>/apps/web/\\.next/"],
    testMatch: [
        "<rootDir>/apps/web/services/__tests__/media-*.test.ts",
        "<rootDir>/apps/web/app/api/media/__tests__/delete.test.ts",
    ],
    moduleNameMapper: {
        "^@/(.*)$": "<rootDir>/apps/web/$1",
        "^@models/(.*)$": "<rootDir>/apps/web/models/$1",
        "^@courselit/common-models$": "<rootDir>/packages/common-models/src",
        "^@courselit/common-logic$": "<rootDir>/packages/common-logic/src",
        "^@courselit/utils$": "<rootDir>/packages/utils/src",
    },
    transform: {
        "^.+\\.tsx?$": [
            "ts-jest",
            {
                tsconfig: {
                    target: "ES2020",
                    module: "commonjs",
                    esModuleInterop: true,
                    strictNullChecks: true,
                    isolatedModules: true,
                },
                diagnostics: true,
            },
        ],
    },
};
