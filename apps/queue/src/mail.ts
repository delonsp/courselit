import { createTransport } from "nodemailer";
import { Resend } from "resend";

const transporter = createTransport({
    host: process.env.EMAIL_HOST,
    port: +(process.env.EMAIL_PORT || 587),
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

const resendKey = process.env.RESEND_API_KEY;
const resendClient = resendKey ? new Resend(resendKey) : null;

export async function sendMail({
    from,
    to,
    subject,
    html,
}: {
    from: string;
    to: string;
    subject: string;
    html: string;
}) {
    if (resendClient) {
        const { data, error } = await resendClient.emails.send({
            from,
            to,
            subject,
            html,
        });
        if (error) {
            throw new Error(`Resend rejected mail: ${error.name}`);
        }
        if (!data?.id) {
            throw new Error("Resend returned no message ID");
        }
        // An accepted request is not proof of inbox delivery.
        // Do not fall back to SMTP on ambiguous failures: that can duplicate mail.
        return;
    }

    await transporter.sendMail({ from, to, subject, html });

    if (process.env.NODE_ENV !== "production") {
        // eslint-disable-next-line no-console
        console.log("Mail sent via SMTP", from, to, subject, new Date());
    }
}
