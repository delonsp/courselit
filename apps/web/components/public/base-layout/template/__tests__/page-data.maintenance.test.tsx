/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import Template from "../index";
import { defaultState } from "@components/default-state";
import type { State } from "@courselit/common-models";
const state: State = {
    ...defaultState,
    auth: { guest: true, checked: true },
    message: { message: "", open: false, action: null },
    profile: {
        id: "",
        userId: "",
        fetched: true,
        email: "",
        purchases: [],
        permissions: [],
        avatar: {},
        subscribedToUpdates: false,
    },
};

jest.mock("@courselit/page-blocks", () => ({
    Header: { metadata: { name: "header" } },
    Footer: { metadata: { name: "footer" } },
}));
jest.mock("@courselit/components-library", () => ({ Toaster: () => null }));
jest.mock("@/lib/theme-styles", () => ({ generateThemeStyles: () => "" }));
jest.mock("../editable-widget", () => ({
    __esModule: true,
    default: ({ pageData }) => (
        <span data-testid="page-type">{pageData.pageType}</span>
    ),
}));

it("gives ordinary pages a site context", () => {
    render(
        <Template
            layout={[{ widgetId: "body", name: "text" }]}
            pageData={{}}
            state={state}
        />,
    );
    expect(screen.getByTestId("page-type").textContent).toBe("site");
});

it("preserves the product context", () => {
    render(
        <Template
            layout={[{ widgetId: "body", name: "text" }]}
            pageData={{ pageType: "product" }}
            state={state}
        />,
    );
    expect(screen.getByTestId("page-type").textContent).toBe("product");
});
