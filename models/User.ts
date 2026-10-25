import { Schema, model, models, type Model } from "mongoose";
export interface UserRecord {
    fullName: string;
    email: string;
    passwordHash: string;
    role: "reader" | "admin";
    isActive: boolean;
    favoriteCategories: string[];
}
const schema = new Schema<UserRecord>(
    {
        fullName: { type: String, required: true, maxlength: 100 },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        passwordHash: { type: String, required: true, select: false },
        role: { type: String, enum: ["reader", "admin"], default: "reader" },
        isActive: { type: Boolean, default: true },
        favoriteCategories: {
            type: [String],
            default: [],
        },
    },
    { timestamps: true },
);
export default (models.User as Model<UserRecord>) ||
    model<UserRecord>("User", schema);
