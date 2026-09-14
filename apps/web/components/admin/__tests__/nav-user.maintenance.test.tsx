/** @jest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import { NavUser } from "../dashboard-skeleton/nav-user";
import { ProfileContext } from "@components/contexts";

jest.mock("@components/contexts", () => ({
    ProfileContext: require("react").createContext({ profile: null }),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));
jest.mock("@/components/ui/sidebar", () => ({
    useSidebar: () => ({ isMobile: false }),
    SidebarMenu: ({ children }) => <div>{children}</div>,
    SidebarMenuButton: require("react").forwardRef(({ children }, ref) => (
        <button ref={ref}>{children}</button>
    )),
    SidebarMenuItem: ({ children }) => <div>{children}</div>,
}));

test("profile loading does not crash the dashboard user menu", () => {
    const { container } = render(<NavUser />);
    expect(container.textContent).toBe("");
});

test("the loaded user remains visible in the menu", () => {
    const profile = {
        email: "learner@example.test",
        name: "Learner Example",
        id: "user-id",
        userId: "public-id",
        fetched: true,
        purchases: [],
        permissions: [],
        subscribedToUpdates: false,
        avatar: {},
    };
    render(
        <ProfileContext.Provider value={{ profile, setProfile: jest.fn() }}>
            <NavUser />
        </ProfileContext.Provider>,
    );
    expect(screen.getByText("learner@example.test")).toBeTruthy();
});
