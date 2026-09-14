import DomainModel, { Domain } from "@models/Domain";
import { NextRequest } from "next/server";
import DownloadLinkModel, { DownloadLink } from "@models/DownloadLink";
import { responses } from "@config/strings";
import { error } from "@/services/logger";
import { Readable } from "node:stream";
import archiver from "archiver";
import UserModel from "@models/User";
import type { InternalUser, InternalCourse } from "@courselit/common-logic";
import type { HydratedDocument } from "mongoose";
import { Progress, Constants, Media } from "@courselit/common-models";
import CourseModel from "@models/Course";
import LessonModel, { Lesson } from "@models/Lesson";
import { getMedia } from "@/graphql/media/logic";
import {
    createReadStream,
    createWriteStream,
    existsSync,
    mkdirSync,
    rmSync,
    unlinkSync,
} from "fs";
import { recordActivity } from "@/lib/record-activity";
import path from "node:path";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ token: string }> },
) {
    const domain = await DomainModel.findOne<Domain>({
        name: req.headers.get("domain"),
    });
    if (!domain) {
        return Response.json({ message: "Domain not found" }, { status: 404 });
    }

    const token = (await params).token;
    if (!token) {
        return Response.json({ message: "Missing token" }, { status: 400 });
    }

    const downloadLink: DownloadLink | null = await DownloadLinkModel.findOne({
        token,
        domain: domain._id,
        expiresAt: { $gt: new Date() },
    });
    if (!downloadLink) {
        return Response.json(
            { message: responses.item_not_found },
            { status: 404 },
        );
    }
    if (downloadLink.expiresAt.getTime() - Date.now() < 0) {
        await (downloadLink as any).remove();
        return Response.json(
            { message: responses.download_link_expired },
            { status: 404 },
        );
    }

    const course: InternalCourse | null = await CourseModel.findOne({
        domain: domain._id,
        courseId: downloadLink.courseId,
        published: true,
    });
    if (!course) {
        return Response.json(
            { message: responses.item_not_found },
            { status: 404 },
        );
    }

    const allLessons: Lesson[] = await LessonModel.find(
        {
            courseId: course.courseId,
            domain: domain._id,
        },
        {
            media: 1,
        },
    );

    if (allLessons.length === 0) {
        return Response.json(
            { message: responses.digital_download_no_files },
            { status: 200 },
        );
    }

    const targetDirectory = `/tmp/${domain.name}/${(token as string).substr(
        0,
        16,
    )}-${Date.now()}`;
    const filesDirectory = "files";
    const targetDirectoryForFiles = `${targetDirectory}/${filesDirectory}`;

    try {
        createFolder(targetDirectory);
        createFolder(targetDirectoryForFiles);
        for (let lesson of allLessons) {
            try {
                const media = await getMedia(lesson.media);
                if (media) {
                    await downloadFile(media, targetDirectoryForFiles);
                }
            } catch (err: any) {
                console.error(err.message);
            }
        }
        const zipFileAddress = await createArchive({
            targetDirectory,
            filesDirectory,
            archiveName: course.title,
        });

        // Persistir progresso ANTES de enviar a Response — evita
        // unhandled rejection caso save() falhe após response sent.
        await recordProgress({
            courseId: downloadLink.courseId,
            userId: downloadLink.userId,
        });
        downloadLink.consumed = true;
        await (downloadLink as any).save();

        const zipStream = createReadStream(zipFileAddress);
        const responseHeaders = new Headers({
            "Content-Type": "application/zip",
            "Content-Disposition": `attachment; filename=${course.title}.zip`,
        });

        const webStream = new ReadableStream({
            start(controller) {
                zipStream.on("data", (chunk) => controller.enqueue(chunk));
                zipStream.on("end", () => {
                    controller.close();
                    try {
                        rmSync(targetDirectory, {
                            recursive: true,
                            force: true,
                        });
                    } catch (err: any) {
                        console.error(
                            "[download] cleanup failed:",
                            err?.message,
                        );
                    }
                });
                zipStream.on("error", (err) => controller.error(err));
            },
        });

        return new Response(webStream, { headers: responseHeaders });
    } catch (err: any) {
        error(err.message, {
            fileName: __filename,
            stack: err.stack,
        });
        return Response.json({ message: err.message }, { status: 500 });
    }
}

function createFolder(folderPath: string) {
    if (!existsSync(folderPath)) {
        mkdirSync(folderPath, { recursive: true });
    }
}

async function downloadFile(media: Media, folderPath: string) {
    const filePath = path.join(folderPath, media.originalFileName);

    try {
        const response: any = await fetch(media.file!);
        if (!response.ok) {
            throw new Error(`Failed to download file: ${response.statusText}`);
        }
        if (!response.body) {
            throw new Error("No response body received");
        }

        const blob = await response.blob();
        const readable = Readable.from(Buffer.from(await blob.arrayBuffer()));

        const fileStream = createWriteStream(filePath);
        await new Promise((resolve, reject) => {
            readable.pipe(fileStream);
            readable.on("error", (err: any) => {
                fileStream.close();
                unlinkSync(filePath);
                reject(err);
            });
            fileStream.on("finish", resolve);
        });
    } catch (err) {
        throw err;
    }
}

function createArchive({
    targetDirectory,
    filesDirectory,
    archiveName,
}: {
    targetDirectory: string;
    filesDirectory: string;
    archiveName: string;
}): Promise<string> {
    return new Promise((resolve, reject) => {
        const outputFileName = `${targetDirectory}/${archiveName}.zip`;
        const output = createWriteStream(outputFileName);
        const archive = archiver("zip", { zlib: { level: 9 } });
        output.on("close", () => {
            resolve(outputFileName);
        });
        archive.on("error", (err: any) => {
            reject(err.message);
        });
        archive.pipe(output);
        archive.directory(`${targetDirectory}/${filesDirectory}/`, false);
        archive.finalize();
    });
}

async function recordProgress({
    courseId,
    userId,
}: {
    courseId: string;
    userId: string;
}) {
    const user: HydratedDocument<InternalUser> | null = await UserModel.findOne(
        { userId },
    );
    if (!user) {
        return;
    }

    const enrolledItemIndex = user.purchases.findIndex(
        (progress: Progress) => progress.courseId === courseId,
    );

    if (enrolledItemIndex === -1) {
        return;
    }

    user.purchases[enrolledItemIndex].downloaded = true;
    await user.save();

    await recordActivity({
        domain: user.domain,
        userId: user.userId,
        type: Constants.ActivityType.DOWNLOADED,
        entityId: courseId,
    });
}
