import { deleteLesson, deleteAllLessons } from "../../graphql/lessons/logic";
import Lesson from "../../models/Lesson";
import Course from "../../models/Course";
import { deleteStoredMedia } from "../media-storage";
jest.mock("../../models/Lesson", () => ({
    __esModule: true,
    default: {
        findOne: jest.fn(),
        find: jest.fn(),
        deleteOne: jest.fn(),
        deleteMany: jest.fn(),
    },
}));
jest.mock("../../models/Course", () => ({
    __esModule: true,
    default: { findOne: jest.fn() },
}));
jest.mock("../../models/LessonEvaluation", () => ({
    __esModule: true,
    default: {},
}));
jest.mock("../../models/Certificate", () => ({
    __esModule: true,
    default: {},
}));
jest.mock("../../lib/graphql", () => ({
    checkIfAuthenticated: jest.fn(),
    checkOwnershipWithoutModel: jest.fn(),
}));
jest.mock("../../graphql/lessons/helpers", () => ({}));
jest.mock("../../graphql/users/logic", () => ({ recordProgress: jest.fn() }));
jest.mock("../../lib/record-activity", () => ({ recordActivity: jest.fn() }));
jest.mock("../logger", () => ({ error: jest.fn() }));
jest.mock("../media-storage", () => ({ deleteStoredMedia: jest.fn() }));
jest.mock("@courselit/utils", () => ({
    checkPermission: jest.requireActual(
        "../../../../packages/utils/src/check-permissions",
    ).default,
}));
const media = { mediaId: "synthetic", originalFileName: "file.pdf" };
const ctx = {
    subdomain: { _id: "domain", name: "academy" },
    user: { permissions: ["course:manage_any"] },
} as any;
let course: any;
beforeEach(() => {
    jest.resetAllMocks();
    course = { lessons: ["lesson"], save: jest.fn() };
    (Lesson.findOne as jest.Mock).mockResolvedValue({
        _id: "lesson-db",
        lessonId: "lesson",
        media,
    });
    (Course.findOne as jest.Mock).mockReturnValue({
        elemMatch: jest.fn().mockResolvedValue(course),
    });
});
it("retains lesson and parent linkage when storage fails", async () => {
    (deleteStoredMedia as jest.Mock).mockRejectedValue(new Error("offline"));
    await expect(deleteLesson("lesson", ctx)).rejects.toThrow("offline");
    expect(course.lessons).toEqual(["lesson"]);
    expect(course.save).not.toHaveBeenCalled();
    expect(Lesson.deleteOne).not.toHaveBeenCalled();
});
it("deletes media before changing lesson records", async () => {
    await deleteLesson("lesson", ctx);
    expect(deleteStoredMedia).toHaveBeenCalledWith(media, "academy");
    expect(course.lessons).toEqual([]);
    expect(course.save).toHaveBeenCalledTimes(1);
    expect(Lesson.deleteOne).toHaveBeenCalledWith({
        _id: "lesson-db",
        domain: "domain",
    });
});
it("bulk deletion uses nested lesson media and preserves records on error", async () => {
    (Lesson.find as jest.Mock).mockResolvedValue([{ media }]);
    (deleteStoredMedia as jest.Mock).mockRejectedValue(new Error("offline"));
    await expect(deleteAllLessons("course", ctx)).rejects.toThrow("offline");
    expect(Lesson.find).toHaveBeenCalledWith(
        {
            courseId: "course",
            domain: "domain",
            "media.mediaId": { $exists: true, $ne: null },
        },
        { media: 1 },
    );
    expect(Lesson.deleteMany).not.toHaveBeenCalled();
});
it("bulk deletion passes full metadata for every media before removing lessons", async () => {
    (Lesson.find as jest.Mock).mockResolvedValue([
        { media },
        { media: { ...media, mediaId: "second" } },
    ]);
    await deleteAllLessons("course", ctx);
    expect(deleteStoredMedia).toHaveBeenCalledTimes(2);
    expect(Lesson.deleteMany).toHaveBeenCalledWith({
        courseId: "course",
        domain: "domain",
    });
});
