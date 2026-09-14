module.exports = {
    testEnvironment: "node",
    modulePathIgnorePatterns: ["<rootDir>/apps/web/\\.next/"],
    testMatch: ["<rootDir>/apps/web/**/__tests__/*.maintenance.test.ts?(x)"],
    moduleNameMapper: {
        "^@courselit/components-library$":
            "<rootDir>/packages/components-library/src",
        "\\.(css|less|scss|sass)$": require.resolve("identity-obj-proxy", {
            paths: [__dirname + "/apps/web"],
        }),
        "^@/(.*)$": "<rootDir>/apps/web/$1",
        "^@components/(.*)$": "<rootDir>/apps/web/components/$1",
        "^@ui-lib/(.*)$": "<rootDir>/apps/web/ui-lib/$1",
        "^@ui-config/(.*)$": "<rootDir>/apps/web/ui-config/$1",
        "^@models/(.*)$": "<rootDir>/apps/web/models/$1",
        "^@config/(.*)$": "<rootDir>/apps/web/config/$1",
        "^@courselit/(common-models|common-logic|utils|email-editor|page-primitives)$":
            "<rootDir>/packages/$1/src",
        "^@sindresorhus/slugify$": "<rootDir>/apps/web/__mocks__/slugify.ts",
        "^nanoid$": "<rootDir>/apps/web/__mocks__/nanoid.ts",
        "^slugify$": "<rootDir>/apps/web/__mocks__/slugify.ts",
    },
    transform: {
        "^.+\\.tsx?$": [
            require.resolve("ts-jest", { paths: [__dirname + "/apps/web"] }),
            {
                tsconfig: {
                    target: "ES2020",
                    module: "commonjs",
                    jsx: "react-jsx",
                    esModuleInterop: true,
                    strictNullChecks: true,
                    isolatedModules: true,
                },
                diagnostics: true,
            },
        ],
    },
};
