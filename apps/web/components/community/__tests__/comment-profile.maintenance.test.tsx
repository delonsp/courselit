/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { CommunityComment, Constants } from "@courselit/common-models";
import { Comment } from "../comment";

jest.mock("@courselit/components-library", () => ({
    useToast: () => ({ toast: jest.fn() }),
}));

jest.mock("@courselit/utils", () => ({ FetchBuilder: jest.fn() }));

const comment: CommunityComment = {
    communityId: "community-1",
    postId: "post-1",
    commentId: "comment-1",
    content: "A community comment",
    media: [],
    likesCount: 0,
    updatedAt: "1789398000000",
    createdAt: "1789398000000",
    hasLiked: false,
    replies: [],
    deleted: false,
    user: {
        userId: "author-1",
        email: "author@example.test",
        name: "Author",
        active: true,
        purchases: [],
        permissions: [],
        createdAt: new Date(0),
        updatedAt: new Date(0),
        subscribedToUpdates: false,
        lead: Constants.leads[0],
        avatar: {
            mediaId: "avatar-1",
            originalFileName: "avatar.png",
            mimeType: "image/png",
            size: 1,
            access: "public",
            file: "/avatar.png",
            thumbnail: "/avatar.png",
        },
    },
};

test("a comment remains readable before membership and profile finish loading", () => {
    render(
        <Comment
            communityId="community-1"
            comment={comment}
            onLike={jest.fn()}
            onReply={jest.fn()}
            onDelete={jest.fn()}
        />,
    );
    expect(screen.getByText("A community comment")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(screen.queryByPlaceholderText("Write a reply...")).toBeNull();
    expect(screen.queryByText("Delete")).toBeNull();
});
