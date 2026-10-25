import { Schema, model, models, type Model } from "mongoose";

export interface RateLimitRecord {
  _id: string;
  count: number;
  expiresAt: Date;
}

const schema = new Schema<RateLimitRecord>(
  {
    _id: { type: String, required: true },
    count: { type: Number, default: 0, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: false },
);

export default (models.RateLimit as Model<RateLimitRecord>) ||
  model<RateLimitRecord>("RateLimit", schema);