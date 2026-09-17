/** @jest-environment node */
import { getUserContent } from "../logic";
import UserModel from "@models/User";
import CourseModel from "@models/Course";
import MembershipModel from "@models/Membership";
import Domain from "@models/Domain";

let domain: any, otherDomain: any, admin: any, student: any;
const ctx = (user: any) => ({ user, subdomain: domain }) as any;
async function course(id: string, extra: any = {}) {
    return CourseModel.create({
        domain: domain._id,
        courseId: id,
        title: id,
        creatorId: "another-admin",
        pageId: `page-${id}`,
        slug: id,
        type: "course",
        cost: 0,
        costType: "free",
        privacy: "unlisted",
        published: false,
        lessons: ["lesson"],
        ...extra,
    });
}
async function membership(user: any, id: string, status = "active") {
    return MembershipModel.create({
        domain: domain._id,
        userId: user.userId,
        entityId: id,
        entityType: "course",
        paymentPlanId: "plan",
        membershipId: `${user.userId}-${id}`,
        sessionId: `${user.userId}-${id}`,
        status,
    });
}
beforeEach(async () => {
    domain = await Domain.create({
        name: "admin-access",
        email: "admin@example.test",
    });
    otherDomain = await Domain.create({
        name: "other",
        email: "other@example.test",
    });
    admin = await UserModel.create({
        domain: domain._id,
        userId: "admin",
        unsubscribeToken: "admin-test-token",
        email: "admin@example.test",
        active: true,
        permissions: ["course:manage_any", "user:manage"],
        purchases: [],
    });
    student = await UserModel.create({
        domain: domain._id,
        userId: "student",
        unsubscribeToken: "student-test-token",
        email: "student@example.test",
        active: true,
        permissions: ["course:enroll"],
        purchases: [],
    });
});
afterEach(async () => {
    await Promise.all([
        UserModel.deleteMany({}),
        CourseModel.deleteMany({}),
        MembershipModel.deleteMany({}),
        Domain.deleteMany({}),
    ]);
});
test("admins see current and newly created draft/unlisted courses, without database writes", async () => {
    await course("existing");
    const before = await UserModel.findById(admin._id).lean();
    expect((await getUserContent(ctx(admin))).map((x) => x.entity.id)).toEqual([
        "existing",
    ]);
    await course("new");
    const content = await getUserContent(ctx(admin));
    expect(content.map((x) => x.entity.id)).toEqual(["existing", "new"]);
    expect(content.every((x) => x.entity.completedLessonsCount === 0)).toBe(
        true,
    );
    expect(await MembershipModel.countDocuments()).toBe(0);
    expect(await UserModel.findById(admin._id).lean()).toEqual(before);
});
test("admin access stays within the domain, excludes blogs, and does not duplicate enrolled courses", async () => {
    await course("enrolled");
    await membership(admin, "enrolled");
    await course("foreign", { domain: otherDomain._id });
    await course("post", { type: "blog" });
    expect((await getUserContent(ctx(admin))).map((x) => x.entity.id)).toEqual([
        "enrolled",
    ]);
});
test("learners see only active memberships, including when inspected by an admin", async () => {
    await course("active");
    await course("expired");
    await course("new");
    await membership(student, "active");
    await membership(student, "expired", "expired");
    expect(
        (await getUserContent(ctx(student))).map((x) => x.entity.id),
    ).toEqual(["active"]);
    expect(
        (await getUserContent(ctx(admin), student.userId)).map(
            (x) => x.entity.id,
        ),
    ).toEqual(["active"]);
});
test("removing the admin permission removes automatic access; course creators alone do not get all courses", async () => {
    await course("new");
    await UserModel.updateOne(
        { userId: admin.userId },
        { $set: { permissions: ["course:manage"] } },
    );
    expect(await getUserContent(ctx(admin))).toEqual([]);
});
