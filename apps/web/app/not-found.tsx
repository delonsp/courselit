import Link from "next/link";
import {
    PAGE_NOT_FOUND_DESCRIPTION,
    PAGE_NOT_FOUND_HOME,
    PAGE_NOT_FOUND_MY_COURSES,
    PAGE_NOT_FOUND_TITLE,
} from "@ui-config/strings";

export default function NotFound() {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-6 text-center text-foreground">
            <p className="text-6xl font-semibold text-slate-300">404</p>
            <h1 className="text-2xl font-semibold">{PAGE_NOT_FOUND_TITLE}</h1>
            <p className="max-w-md text-slate-500">
                {PAGE_NOT_FOUND_DESCRIPTION}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                    href="/"
                    className="rounded-md bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
                >
                    {PAGE_NOT_FOUND_HOME}
                </Link>
                <Link
                    href="/dashboard/my-content"
                    className="rounded-md border border-slate-300 px-5 py-2.5 font-semibold hover:bg-slate-100"
                >
                    {PAGE_NOT_FOUND_MY_COURSES}
                </Link>
            </div>
        </main>
    );
}
