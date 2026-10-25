import { Schema, model, models } from "mongoose";
const schema = new Schema({
  tokenHash: { type: String, required: true, unique: true, select: false },
  linkId: { type: String, required: true, enum: ["link1", "link2", "link3", "link4"] },
  group: { type: String, required: true, enum: ["A", "B"] },
  stage: { type: Number, required: true, enum: [1, 2] },
  uiVersion: { type: String, required: true, enum: ["V1", "V2"] },
  orderGroup: { type: String, required: true, enum: ["V1_FIRST", "V2_FIRST"] },
  taskSet: { type: String, required: true, enum: ["A", "B"] },
  userId: {
    type: String,
    default: null,
    index: true,
  },
  consentedAt: { type: Date, default: null },
  finishedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default models.StudySession || model("StudySession", schema);
