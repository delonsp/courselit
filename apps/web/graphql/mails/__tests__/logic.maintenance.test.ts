/** @jest-environment node */
import mongoose from "mongoose";
import SequenceModel from "@models/Sequence";
import UserModel from "@models/User";
import DomainModel from "@models/Domain";
import constants from "@config/constants";
import { Constants } from "@courselit/common-models";
import { defaultEmail } from "../default-email";
import {
    addMailToSequence,
    deleteMailFromSequence,
    pauseSequence,
    updateMail,
} from "../logic";
import { responses } from "@config/strings";
import type GQLContext from "@models/GQLContext";

jest.mock("../../users/logic", () => ({}));
jest.mock("../../paymentplans/logic", () => ({}));
jest.mock("@/app/api/payment/helpers", () => ({}));
jest.mock("../helpers", () => ({ removeRule: jest.fn() }));

const ctx: GQLContext = {
    user: new UserModel({
        userId: "editor",
        permissions: [constants.permissions.manageUsers],
    }),
    subdomain: new DomainModel({ _id: new mongoose.Types.ObjectId() }),
    address: "http://localhost",
};

function sequence() {
    return new SequenceModel({
        domain: ctx.subdomain._id,
        creatorId: "editor",
        sequenceId: "sequence",
        type: "broadcast",
        title: "Broadcast",
        status: Constants.sequenceStatus[0],
        emails: [
            {
                emailId: "mail",
                subject: "Subject",
                content: defaultEmail,
                delayInMillis: Date.now() + 60_000,
            },
        ],
        emailsOrder: ["mail"],
    });
}

afterEach(() => jest.restoreAllMocks());

test("broadcast editing stores the structured email JSON", async () => {
    const mail = sequence();
    jest.spyOn(SequenceModel, "findOne").mockResolvedValue(mail);
    jest.spyOn(mail, "save").mockResolvedValue(mail);
    const content = { ...defaultEmail, meta: { previewText: "Updated" } };
    const result = await updateMail({
        ctx,
        sequenceId: mail.sequenceId,
        content: JSON.stringify(content),
    });
    expect(result?.emails[0].content?.meta.previewText).toBe("Updated");
    expect(mail.validateSync()).toBeUndefined();
});

test.each([
    addMailToSequence,
    (context: GQLContext, id: string) =>
        deleteMailFromSequence({
            ctx: context,
            sequenceId: id,
            emailId: "mail",
        }),
])(
    "a missing sequence returns null instead of dereferencing it",
    async (operation) => {
        jest.spyOn(SequenceModel, "findOne").mockResolvedValue(null);
        await expect(operation(ctx, "missing")).resolves.toBeNull();
    },
);

test("an upcoming broadcast can be paused", async () => {
    const mail = sequence();
    mail.status = Constants.sequenceStatus[1];
    jest.spyOn(SequenceModel, "findOne").mockResolvedValue(mail);
    jest.spyOn(mail, "save").mockResolvedValue(mail);
    const result = await pauseSequence({ ctx, sequenceId: mail.sequenceId });
    expect(result.status).toBe(Constants.sequenceStatus[2]);
});

test("a due broadcast cannot be paused", async () => {
    const mail = sequence();
    mail.status = Constants.sequenceStatus[1];
    mail.emails[0].delayInMillis = Date.now() - 60_000;
    jest.spyOn(SequenceModel, "findOne").mockResolvedValue(mail);
    await expect(
        pauseSequence({ ctx, sequenceId: mail.sequenceId }),
    ).rejects.toThrow(responses.mail_already_sent);
});

test("a user without mail management permission cannot pause broadcasts", async () => {
    const mail = sequence();
    mail.status = Constants.sequenceStatus[1];
    const restricted: GQLContext = {
        ...ctx,
        user: new UserModel({ userId: "student", permissions: [] }),
    };
    jest.spyOn(SequenceModel, "findOne").mockResolvedValue(mail);
    const save = jest.spyOn(mail, "save").mockResolvedValue(mail);
    await expect(
        pauseSequence({ ctx: restricted, sequenceId: mail.sequenceId }),
    ).rejects.toThrow(responses.action_not_allowed);
    expect(save).not.toHaveBeenCalled();
});
