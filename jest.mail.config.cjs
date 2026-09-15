module.exports = {
    ...require("./jest.maintenance.config.cjs"),
    testMatch: ["<rootDir>/apps/**/__tests__/*.mail.test.ts"],
};
