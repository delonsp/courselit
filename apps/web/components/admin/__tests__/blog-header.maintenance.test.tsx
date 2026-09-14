/** @jest-environment jsdom */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import BlogHeader from "../blogs/editor/layout/header";
import { deleteProduct } from "../blogs/helpers";

jest.mock("../blogs/editor/course-hook", () => ({
    __esModule: true,
    default: () => ({
        courseId: "blog-public-id",
        title: "Example",
        slug: "example",
    }),
}));
jest.mock("../blogs/helpers", () => ({ deleteProduct: jest.fn() }));
jest.mock("@courselit/icons", () => ({ MoreVert: () => null }));
jest.mock("next/navigation", () => ({
    useRouter: () => ({ replace: jest.fn() }),
}));
jest.mock("next/dynamic", () => ({
    __esModule: true,
    default: () => () => null,
}));
jest.mock("@ui-lib/utils", () => ({ truncate: (value: string) => value }));
jest.mock("@components/contexts", () => ({
    AddressContext: require("react").createContext({
        backend: "https://example.test",
    }),
}));
jest.mock("@courselit/components-library", () => ({
    Menu2: ({ children }) => <div>{children}</div>,
    MenuItem: ({ children, onClick }) =>
        onClick ? (
            <button onClick={onClick}>Delete blog</button>
        ) : (
            <div>{children}</div>
        ),
    Link: ({ children, href }) => <a href={href}>{children}</a>,
    Breadcrumbs: ({ children }) => <div>{children}</div>,
    useToast: () => ({ toast: jest.fn() }),
}));

test("blog deletion sends the public course ID selected by the query", () => {
    render(<BlogHeader id="blog-public-id" />);
    fireEvent.click(screen.getByText("Delete blog"));
    expect(deleteProduct).toHaveBeenCalledWith(
        expect.objectContaining({ id: "blog-public-id" }),
    );
});
