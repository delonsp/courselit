/** @jest-environment node */
import schema from "../index";
import { graphql } from "graphql";
import mongoose from "mongoose";
import SequenceModel from "@models/Sequence";
import { responses } from "@config/strings";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/services/queue", () => ({}));

test("the schema keeps the page editor API and omits unsupported legacy storage", () => {
    const queries = schema.getQueryType().getFields();
    const mutations = schema.getMutationType().getFields();
    expect(queries).toHaveProperty("getPage");
    expect(mutations).toHaveProperty("updatePage");
    expect(mutations).toHaveProperty("publish");
    for (const name of [
        "getWidgetSettings",
        "getWidgetData",
        "getSiteWidgetsSettings",
    ]) {
        expect(queries).not.toHaveProperty(name);
    }
    for (const name of [
        "saveLink",
        "deleteLink",
        "saveWidgetSettings",
        "saveWidgetData",
        "clearWidgetData",
    ]) {
        expect(mutations).not.toHaveProperty(name);
    }
});

test("anonymous GraphQL requests cannot pause a mail sequence", async () => {
    const find = jest.spyOn(SequenceModel, "findOne").mockResolvedValue(null);
    const result = await graphql({
        schema,
        source: 'mutation { pauseSequence(sequenceId: "sequence") { sequenceId } }',
        contextValue: { subdomain: { _id: new mongoose.Types.ObjectId() } },
    });
    expect(result.errors?.[0].message).toBe(
        responses.request_not_authenticated,
    );
    expect(find).not.toHaveBeenCalled();
    find.mockRestore();
});
