import { Schema, model, models } from "mongoose";

const ChapterSchema = new Schema(
    {
        title: {
            type: String,
            required: true,
        },

        slug: {
            type: String,
            required: true,
        },

        order: {
            type: Number,
            required: true,
        },

        content: {
            type: String,
            required: true,
        },
    },
    {
        _id: false,
    },
);

const BookSchema = new Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },

        slug: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },

        author: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            default: "",
        },

        coverImage: {
            type: String,
            required: true,
        },

        language: {
            type: String,
            enum: ["vi", "en"],
            required: true,
        },

        categories: {
            type: [String],
            default: [],
        },

        publishedYear: {
            type: Number,
            default: null,
        },

        chapters: {
            type: [ChapterSchema],
            default: [],
        },

        copyright: {
            status: {
                type: String,
                enum: [
                    "public-domain",
                    "licensed",
                    "copyrighted",
                    "owned",
                ],
                required: true,
            },

            license: {
                type: String,
                default: "",
            },

            sourceName: {
                type: String,
                required: true,
            },

            sourceUrl: {
                type: String,
                required: true,
            },

            verifiedAt: {
                type: Date,
                default: Date.now,
            },

            notes: {
                type: String,
                default: "",
            },
        },
    },
    {
        timestamps: true,
    },
);

const Book = models.Book || model("Book", BookSchema);

export default Book;