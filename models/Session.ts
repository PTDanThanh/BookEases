import { Schema, model, models, type Model, type Types } from "mongoose";

export interface SessionRecord {
  userId: Types.ObjectId;
  refreshHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

const schema = new Schema<SessionRecord>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refreshHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default (models.Session as Model<SessionRecord>) ||
  model<SessionRecord>("Session", schema);
