/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { ProfileContext } from "@components/contexts";
import { CreatePostDialog } from "../create-post-dialog";

describe("community post composer profile loading", () => {
    it("does not offer a composer before the profile has loaded", () => {
        render(
            <CreatePostDialog
                categories={["General"]}
                onPostCreated={jest.fn()}
            />,
        );
        expect(screen.queryByText("Write something...")).toBeNull();
    });

    it("renders a profile without optional name or email safely", () => {
        render(
            <ProfileContext.Provider
                value={{
                    profile: { userId: "member-1" },
                    setProfile: jest.fn(),
                }}
            >
                <CreatePostDialog
                    categories={["General"]}
                    onPostCreated={jest.fn()}
                />
            </ProfileContext.Provider>,
        );
        expect(screen.getByText("Write something...")).toBeTruthy();
    });
});
