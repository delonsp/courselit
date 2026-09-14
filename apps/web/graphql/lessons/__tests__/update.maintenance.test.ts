/** @jest-environment node */
import mongoose from "mongoose";
import LessonModel from "@models/Lesson";
import UserModel from "@models/User";
import DomainModel from "@models/Domain";
import constants from "@config/constants";
import { updateLesson } from "../logic";
import type GQLContext from "@models/GQLContext";

jest.mock("../../users/logic", () => ({}));
jest.mock("@/lib/record-activity", () => ({}));

// The GraphQL ID selects the lesson; it must not overwrite MongoDB identity.
test("lesson editing keeps database identity and converts serialized content", async () => {
    const domain = new DomainModel({ _id: new mongoose.Types.ObjectId() });
    const ctx: GQLContext = {
        user: new UserModel({
            permissions: [constants.permissions.manageAnyCourse],
        }),
        subdomain: domain,
        address: "http://localhost",
    };
    const lesson = new LessonModel({
        lessonId: "lesson",
        title: "Before",
        type: "embed",
    });
    const databaseId = lesson._id.toString();
    const input = {
        id: "lesson",
        title: "After",
        type: constants.embed,
        content: JSON.stringify({ value: "https://example.com/embed" }),
        downloadable: false,
        requiresEnrollment: true,
    };
    const before = { ...input };
    jest.spyOn(LessonModel, "findOne").mockResolvedValue(lesson);
    jest.spyOn(lesson, "save").mockResolvedValue(lesson);
    try {
        const result = await updateLesson(input, ctx);
        expect(result._id.toString()).toBe(databaseId);
        expect(result.lessonId).toBe("lesson");
        expect(result.title).toBe("After");
        expect(result.content).toEqual({ value: "https://example.com/embed" });
        expect(input).toEqual(before);
    } finally {
        jest.restoreAllMocks();
    }
});
