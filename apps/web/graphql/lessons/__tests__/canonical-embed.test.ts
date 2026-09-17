/** @jest-environment node */
import mongoose from "mongoose";
jest.mock("nanoid", () => ({ nanoid: () => "canonical-test-lesson" }));
import { createLesson, updateLesson } from "../logic";
import LessonModel from "@models/Lesson";
import CourseModel from "@models/Course";
import DomainModel from "@models/Domain";
import UserModel from "@models/User";
let ctx: any;
beforeEach(async () => {
    const domain = await DomainModel.create({
        name: "canonical",
        email: "admin@example.test",
    });
    const user = new UserModel({
        _id: new mongoose.Types.ObjectId(),
        permissions: ["course:manage", "course:manage_any"],
    });
    ctx = { user, subdomain: domain, address: "http://localhost" };
    await CourseModel.create({
        domain: domain._id,
        courseId: "course",
        title: "Test",
        creatorId: "admin",
        pageId: "page",
        type: "course",
        privacy: "unlisted",
        cost: 0,
        costType: "free",
        slug: "test",
        groups: [],
    });
});
afterEach(async () => {
    await Promise.all([
        LessonModel.deleteMany({}),
        CourseModel.deleteMany({}),
        DomainModel.deleteMany({}),
    ]);
});
test("server normalizes create and update, including requests without editor normalization", async () => {
    const input: any = {
        title: "Video",
        type: "embed",
        content: JSON.stringify({
            value: "https://player.mediadelivery.net/play/755253/first",
        }),
        courseId: "course",
        groupId: "group",
        requiresEnrollment: true,
        downloadable: false,
    };
    const created = await createLesson(input, ctx);
    expect((await LessonModel.findById(created._id)).content.value).toBe(
        "https://iframe.mediadelivery.net/embed/755253/first",
    );
    const updated = await updateLesson(
        {
            ...input,
            id: created.lessonId,
            content: JSON.stringify({
                value: "https://iframe.mediadelivery.net/play/755253/second?autoplay=false",
            }),
        },
        ctx,
    );
    expect((await LessonModel.findById(updated._id)).content.value).toBe(
        "https://iframe.mediadelivery.net/embed/755253/second?autoplay=false",
    );
    expect(updated.requiresEnrollment).toBe(true);
    expect((await CourseModel.findOne({ courseId: "course" })).lessons).toEqual(
        [created.lessonId],
    );
});
