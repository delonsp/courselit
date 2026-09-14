/** @jest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import { LessonViewer } from "..";

let mockLesson: {
    lessonId: string;
    courseId: string;
    title: string;
    type: string;
    content?: unknown;
    media?: { file?: string; originalFileName?: string };
};

jest.mock("next/navigation", () => ({
    useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/app/(with-contexts)/helpers", () => ({
    getUserProfile: jest.fn(),
}));
jest.mock("@ui-lib/utils", () => ({ isEnrolled: () => false }));
jest.mock("@courselit/icons", () => ({
    ArrowLeft: () => null,
    ArrowRight: () => null,
    ArrowDownward: () => null,
}));
jest.mock("@courselit/utils", () => ({
    checkPermission: () => false,
    FetchBuilder: jest.fn().mockImplementation(() => {
        const builder = {
            setUrl: () => builder,
            setPayload: () => builder,
            setIsGraphQLEndpoint: () => builder,
            build: () => ({ exec: async () => ({ lesson: mockLesson }) }),
        };
        return builder;
    }),
}));
jest.mock("@courselit/components-library", () => ({
    TextRenderer: ({ json }) => (
        <pre data-testid="text-content">{JSON.stringify(json)}</pre>
    ),
    Link: ({ href, children }) => <a href={href}>{children}</a>,
    Button2: ({ children }) => <button>{children}</button>,
    Skeleton: () => <div />,
    Form: ({ children }) => <form>{children}</form>,
    FormSubmit: ({ text }) => <button>{text}</button>,
    useToast: () => ({ toast: jest.fn() }),
}));
jest.mock("../embed-viewer", () => ({
    __esModule: true,
    default: ({ content, watermark }) => (
        <pre data-testid="embed-content">
            {JSON.stringify({ content, watermark })}
        </pre>
    ),
}));

const profile = {
    id: "internal-user",
    userId: "learner",
    email: "learner@example.test",
    name: "Learner",
    fetched: true,
    purchases: [],
    permissions: [],
    subscribedToUpdates: false,
    avatar: {},
};

function renderViewer() {
    return render(
        <LessonViewer
            slug="course"
            lessonId="lesson"
            productId="course"
            profile={profile}
            setProfile={jest.fn()}
            address={{
                backend: "https://example.test",
                frontend: "https://example.test",
            }}
        />,
    );
}

beforeEach(() => {
    mockLesson = {
        lessonId: "lesson",
        courseId: "course",
        title: "Example lesson",
        type: "TEXT",
    };
});

test("a valid text document reaches the text renderer unchanged", async () => {
    const content = {
        type: "doc",
        content: [
            {
                type: "paragraph",
                content: [{ type: "text", text: "Lesson text" }],
            },
        ],
    };
    mockLesson.content = content;
    renderViewer();
    expect(
        JSON.parse(
            (await screen.findByTestId("text-content")).textContent || "{}",
        ),
    ).toEqual(content);
});

test("a valid Bunny embed retains the learner watermark", async () => {
    const content = { value: "https://iframe.mediadelivery.net/embed/1/video" };
    mockLesson.type = "EMBED";
    mockLesson.content = content;
    renderViewer();
    expect(
        JSON.parse(
            (await screen.findByTestId("embed-content")).textContent || "{}",
        ),
    ).toEqual({
        content,
        watermark: { name: "Learner", email: "learner@example.test" },
    });
});

test("a file without a download URL does not render an unusable link", async () => {
    mockLesson.type = "FILE";
    mockLesson.media = { originalFileName: "handout.pdf" };
    renderViewer();
    await screen.findByText("Example lesson");
    expect(screen.queryByRole("link")).toBeNull();
});

test("a file with a download URL remains downloadable", async () => {
    mockLesson.type = "FILE";
    mockLesson.media = {
        originalFileName: "handout.pdf",
        file: "https://example.test/handout.pdf",
    };
    renderViewer();
    expect(
        (await screen.findByRole("link", { name: "handout.pdf" })).getAttribute(
            "href",
        ),
    ).toBe("https://example.test/handout.pdf");
});

test("legacy quiz questions render without optional passing-grade metadata", async () => {
    mockLesson.type = "QUIZ";
    mockLesson.content = {
        questions: [
            { text: "Choose the right answer", options: [{ text: "Answer" }] },
        ],
    };
    renderViewer();
    expect(await screen.findByText("1. Choose the right answer")).toBeTruthy();
    expect(screen.getByRole("checkbox")).toBeTruthy();
});
