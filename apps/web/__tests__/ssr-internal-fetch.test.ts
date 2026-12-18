/**
 * @jest-environment node
 */
// Regression guard: SSR must fetch the app's own API through
// INTERNAL_BACKEND_URL, never through the public URL (which goes out to the
// cloud NAT, through Traefik and back). On 17/12/2026 every homepage render
// still made 8 such round trips from nested layouts/pages.
import fs from "fs";
import path from "path";
import { getFullSiteSetup } from "@ui-lib/utils";
import WithContextsLayout from "../app/(with-contexts)/layout";
import HomePage, {
    generateMetadata as homeMetadata,
} from "../app/(with-contexts)/(with-layout)/page";

jest.mock("next/headers", () => ({
    headers: jest.fn(
        async () =>
            new Headers({
                "x-forwarded-proto": "https",
                host: "academia.drsolution.online",
            }),
    ),
}));
jest.mock("@/auth", () => ({ auth: jest.fn(async () => null) }));
jest.mock("@ui-lib/utils", () => ({
    getFullSiteSetup: jest.fn(async () => undefined),
}));
jest.mock("../app/(with-contexts)/layout-with-context", () => ({
    __esModule: true,
    default: () => null,
}));
jest.mock(
    "../app/(with-contexts)/(with-layout)/p/[id]/client-side-page",
    () => ({
        __esModule: true,
        default: () => null,
    }),
);
jest.mock("../app/(with-contexts)/(with-layout)/first-run-popup", () => ({
    __esModule: true,
    default: () => null,
}));

const INTERNAL = "http://127.0.0.1:3000";
const PUBLIC = "https://academia.drsolution.online";
const APP_DIR = path.join(__dirname, "..", "app");

// Server files allowed to read the public address: only where the value is
// handed to the browser (React context). Their own fetches must still use
// getInternalAddress.
const PUBLIC_ADDRESS_ALLOWED = [path.join("(with-contexts)", "layout.tsx")];

function serverFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            return entry.name === "__tests__" ? [] : serverFiles(full);
        }
        if (!/\.(ts|tsx)$/.test(entry.name)) {
            return [];
        }
        const head = fs.readFileSync(full, "utf8").split("\n", 5).join("\n");
        return /^\s*["']use client["']/m.test(head) ? [] : [full];
    });
}

describe("SSR self-fetch uses the internal address", () => {
    const originalEnv = process.env;

    beforeEach(() => {
        process.env = { ...originalEnv, INTERNAL_BACKEND_URL: INTERNAL };
        jest.clearAllMocks();
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    it("no server file reads the public address, except where it goes to the browser", () => {
        const offenders = serverFiles(APP_DIR)
            .filter((file) =>
                // calls only; the definition in app/actions.ts is fine
                /(?<!function )getAddressFromHeaders\(/.test(
                    fs.readFileSync(file, "utf8"),
                ),
            )
            .map((file) => path.relative(APP_DIR, file))
            .filter((file) => !PUBLIC_ADDRESS_ALLOWED.includes(file));

        expect(offenders).toEqual([]);
    });

    it("(with-contexts) layout fetches internally but gives the browser the public address", async () => {
        const element: any = await WithContextsLayout({ children: null });

        expect(getFullSiteSetup).toHaveBeenCalledTimes(1);
        expect(getFullSiteSetup).toHaveBeenCalledWith(INTERNAL);
        expect(element.props.address).toBe(PUBLIC);
    });

    it("homepage metadata and page fetch internally", async () => {
        await homeMetadata();
        await HomePage({ searchParams: Promise.resolve({}) });

        expect(getFullSiteSetup).toHaveBeenCalledTimes(2);
        expect(getFullSiteSetup).toHaveBeenNthCalledWith(
            1,
            INTERNAL,
            "homepage",
        );
        expect(getFullSiteSetup).toHaveBeenNthCalledWith(
            2,
            INTERNAL,
            "homepage",
        );
    });
});
