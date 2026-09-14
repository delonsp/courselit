/** @jest-environment jsdom */
import { render } from "@testing-library/react";
import { NotificationsViewer } from "@components/notifications-viewer";
import { ProfileContext, ServerConfigContext } from "@components/contexts";

jest.mock("next/navigation", () => ({
    useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@courselit/components-library", () => ({
    useToast: () => ({ toast: jest.fn() }),
}));
jest.mock("@courselit/utils", () => ({
    FetchBuilder: jest.fn().mockImplementation(() => ({
        setUrl() {
            return this;
        },
        setIsGraphQLEndpoint() {
            return this;
        },
        setPayload() {
            return this;
        },
        build() {
            return { exec: async () => ({}) };
        },
    })),
}));

describe("notification connection and profile lifecycle", () => {
    const close = jest.fn();
    const EventSourceStub = jest.fn(() => ({ close, onmessage: null }));
    const originalEventSource = globalThis.EventSource;

    beforeEach(() => {
        jest.clearAllMocks();
        Object.defineProperty(globalThis, "EventSource", {
            configurable: true,
            writable: true,
            value: EventSourceStub,
        });
    });
    afterAll(() => {
        Object.defineProperty(globalThis, "EventSource", {
            configurable: true,
            writable: true,
            value: originalEventSource,
        });
    });

    it("does not connect while the profile is loading", () => {
        render(
            <ServerConfigContext.Provider
                value={{
                    turnstileSiteKey: "",
                    queueServer: "https://queue.example.test",
                }}
            >
                <NotificationsViewer />
            </ServerConfigContext.Provider>,
        );
        expect(EventSourceStub).not.toHaveBeenCalled();
    });

    it("opens the member connection and closes it when the profile disappears", () => {
        const view = render(
            <ServerConfigContext.Provider
                value={{
                    turnstileSiteKey: "",
                    queueServer: "https://queue.example.test",
                }}
            >
                <ProfileContext.Provider
                    value={{
                        profile: { userId: "member-1" },
                        setProfile: jest.fn(),
                    }}
                >
                    <NotificationsViewer />
                </ProfileContext.Provider>
            </ServerConfigContext.Provider>,
        );
        expect(EventSourceStub).toHaveBeenCalledWith(
            "https://queue.example.test/sse/member-1",
        );
        view.rerender(
            <ServerConfigContext.Provider
                value={{
                    turnstileSiteKey: "",
                    queueServer: "https://queue.example.test",
                }}
            >
                <ProfileContext.Provider
                    value={{ profile: null, setProfile: jest.fn() }}
                >
                    <NotificationsViewer />
                </ProfileContext.Provider>
            </ServerConfigContext.Provider>,
        );
        expect(close).toHaveBeenCalledTimes(1);
        expect(EventSourceStub).toHaveBeenCalledTimes(1);
    });
});
