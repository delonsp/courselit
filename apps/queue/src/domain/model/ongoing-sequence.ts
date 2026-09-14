import { OngoingSequence as OS } from "@courselit/common-models";
import mongoose, { Schema, type HydratedDocument, type Types } from "mongoose";

type OngoingSequenceRecord = OS & {
    domain: Types.ObjectId;
};

export type OngoingSequence = HydratedDocument<OngoingSequenceRecord>;

const OngoingSequenceSchema = new Schema<OngoingSequenceRecord>(
    {
        domain: { type: mongoose.Schema.Types.ObjectId, required: true },
        sequenceId: { type: String, required: true, index: true },
        userId: { type: String, required: true },
        nextEmailScheduledTime: { type: Number, required: true },
        retryCount: { type: Number, required: true, default: 0 },
        sentEmailIds: { type: [String] },
    },
    {
        timestamps: true,
    },
);

OngoingSequenceSchema.index({ sequenceId: 1, userId: 1 }, { unique: true });

export default mongoose.models.OngoingSequence
    ? mongoose.model<OngoingSequenceRecord>("OngoingSequence")
    : mongoose.model<OngoingSequenceRecord>(
          "OngoingSequence",
          OngoingSequenceSchema,
      );
