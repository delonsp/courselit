jest.mock("@components/public/scaffold", () => ({}));
jest.mock("@components/contexts", () => ({}));
jest.mock("@ui-lib/utils", () => ({}));
jest.mock("@courselit/icons", () => ({}));
import { isGroupAccessibleToUser } from "../layout-with-sidebar";

const course = { courseId: "course" } as any;
const group = { id: "drip", drip: { status: true } } as any;
test("admins can browse scheduled sections without enrollment", () => {
    expect(
        isGroupAccessibleToUser(
            course,
            { permissions: ["course:manage_any"], purchases: [] } as any,
            group,
        ),
    ).toBe(true);
});
test("students still need a released group", () => {
    expect(
        isGroupAccessibleToUser(
            course,
            { permissions: ["course:enroll"], purchases: [] } as any,
            group,
        ),
    ).toBe(false);
    expect(
        isGroupAccessibleToUser(
            course,
            {
                permissions: ["course:enroll"],
                purchases: [{ courseId: "course", accessibleGroups: ["drip"] }],
            } as any,
            group,
        ),
    ).toBe(true);
});
