/** @jest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import Mails from "../mails";
import { BROADCASTS } from "@ui-config/strings";

jest.mock("next/navigation", () => ({ useRouter: () => ({}) }));
jest.mock("../mails/request-form", () => ({
    __esModule: true,
    default: () => null,
}));
jest.mock("../mails/sequences-list", () => ({
    __esModule: true,
    default: () => null,
}));
jest.mock("@courselit/utils", () => ({
    FetchBuilder: jest.fn().mockImplementation(() => {
        const builder = {
            setUrl: () => builder,
            setPayload: () => builder,
            setIsGraphQLEndpoint: () => builder,
            build: () => ({ exec: () => new Promise(() => {}) }),
        };
        return builder;
    }),
}));
jest.mock("@courselit/components-library", () => {
    const Container = ({ children }) => <div>{children}</div>;
    return {
        Tabbs: Container,
        Card: Container,
        CardHeader: Container,
        CardDescription: Container,
        CardContent: Container,
        CardFooter: Container,
        CardTitle: Container,
        useToast: () => ({ toast: jest.fn() }),
    };
});

test("mail setup provides a working navigation link to settings", () => {
    render(
        <Mails
            address={{
                backend: "https://example.test",
                frontend: "https://example.test",
            }}
            selectedTab={BROADCASTS}
            loading={false}
        />,
    );
    expect(
        screen
            .getByRole("link", { name: "Go to settings" })
            .getAttribute("href"),
    ).toBe("/dashboard/settings?tab=Mails");
});
