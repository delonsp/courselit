import { NotificationEntityAction } from "@courselit/common-models";
import { jwtUtils } from "@courselit/utils";
import { error, info } from "./logger";
import nodemailer from "nodemailer";
import { Resend } from "resend";
import { responses } from "@/config/strings";
import NotificationModel from "@models/Notification";
import { ObjectId } from "mongodb";

const queueServer = process.env.QUEUE_SERVER || "http://localhost:4000";

function getJwtSecret(): string {
    const jwtSecret = process.env.COURSELIT_JWT_SECRET;
    if (!jwtSecret) {
        throw new Error("COURSELIT_JWT_SECRET is not defined");
    }
    return jwtSecret;
}

const mailHost = process.env.EMAIL_HOST;
const mailUser = process.env.EMAIL_USER;
const mailPass = process.env.EMAIL_PASS;
const mailPort = process.env.EMAIL_PORT ? +process.env.EMAIL_PORT : 587;
const resendKey = process.env.RESEND_API_KEY;

let transporter: any;
const resendClient = resendKey ? new Resend(resendKey) : null;
interface MailProps {
    to: string[];
    subject: string;
    body: string;
    from: string;
}
if (mailHost && mailUser && mailPass && mailPort) {
    transporter = nodemailer.createTransport({
        host: mailHost,
        port: mailPort,
        auth: {
            user: mailUser,
            pass: mailPass,
        },
    });
} else {
    transporter = {
        sendMail: async function () {
            throw new Error("Email provider is not configured");
        },
    };
}

async function sendMailLocally({ to, from, subject, body }: MailProps) {
    if (resendClient) {
        try {
            const { data, error: resendError } = await resendClient.emails.send(
                {
                    from,
                    to,
                    subject,
                    html: body,
                },
            );
            if (resendError) {
                throw new Error(`Resend rejected mail: ${resendError.name}`);
            }
            if (!data?.id) {
                throw new Error("Resend returned no message ID");
            }
            info("Mail accepted by Resend", { messageId: data.id });
            return true;
        } catch {
            error("Error sending mail via Resend");
            // Do not switch providers after an ambiguous network failure.
            return false;
        }
    }

    let atLeastOneSuccessfulSend = false;
    for (const recipient of to) {
        try {
            await transporter.sendMail({
                from,
                to: recipient,
                subject,
                html: body,
            });
            info("Mail delivered via local transporter", {
                to: recipient,
                subject,
            });
            atLeastOneSuccessfulSend = true;
        } catch (err: any) {
            error(`Error sending mail locally: ${err.message}`, {
                stack: err.stack,
            });
        }
    }

    return atLeastOneSuccessfulSend;
}

export async function addMailJob({ to, from, subject, body }: MailProps) {
    try {
        const jwtSecret = getJwtSecret();
        const token = jwtUtils.generateToken({ service: "app" }, jwtSecret);
        const response = await fetch(`${queueServer}/job/mail`, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                to,
                from,
                subject,
                body,
            }),
        });
        const jsonResponse = await response.json();

        if (response.status !== 200) {
            throw new Error(jsonResponse.error);
        }

        info("Mail job enqueued", {
            queueServer,
            to,
            subject,
        });
    } catch {
        error("Error adding mail job", { queueServer });

        const success = await sendMailLocally({ to, from, subject, body });

        if (!success) {
            throw new Error(responses.email_delivery_failed_for_all_recipients);
        }
    }
}

export async function addNotification({
    domain,
    entityId,
    entityAction,
    forUserIds,
    userId,
    entityTargetId,
}: {
    domain: string;
    entityId: string;
    entityAction: NotificationEntityAction;
    forUserIds: string[];
    userId: string;
    entityTargetId?: string;
}) {
    try {
        const jwtSecret = getJwtSecret();
        const token = jwtUtils.generateToken(
            {
                service: "app",
                user: {
                    domain,
                    userId,
                },
            },
            jwtSecret,
        );
        const response = await fetch(`${queueServer}/job/notification`, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                forUserIds,
                entityAction,
                entityId,
                entityTargetId,
            }),
        });
        const jsonResponse = await response.json();

        if (response.status !== 200) {
            throw new Error(jsonResponse.error);
        }
    } catch (err) {
        error(`Error adding notification job: ${err.message}`, {
            domain,
            entityId,
            entityAction,
            forUserIds,
            userId,
            entityTargetId,
        });

        try {
            for (const forUserId of forUserIds) {
                await NotificationModel.create({
                    domain: new ObjectId(domain),
                    userId,
                    forUserId,
                    entityAction,
                    entityId,
                    entityTargetId,
                });
            }
        } catch (err) {
            error(`Error adding notification locally: ${err.message}`, {
                stack: err.stack,
            });
        }
    }
}
