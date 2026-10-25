import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth/require-auth";
import { json, route } from "@/lib/auth/http";

export const runtime = "nodejs";

export async function GET() {
  return route(async () => {
    const { user } = await requireAuth();

    await connectDB();

    const db = mongoose.connection.db;
    if (!db) throw new Error("Chưa kết nối MongoDB.");

    const userId = new mongoose.Types.ObjectId(String(user._id));

    const books = await db
      .collection("bookease_favorites")
      .aggregate([
        { $match: { userId } },
        { $sort: { _id: -1 } },
        {
          $lookup: {
            from: "books",
            localField: "bookId",
            foreignField: "_id",
            as: "book",
          },
        },
        { $unwind: "$book" },
        { $replaceRoot: { newRoot: "$book" } },
        {
          $project: {
            _id: 1,
            slug: 1,
            title: 1,
            author: 1,
            coverImage: 1,
            description: 1,
            categories: 1,
          },
        },
      ])
      .toArray();

    return json({
      success: true,
      data: books.map((book) => ({
        ...book,
        _id: String(book._id),
      })),
    });
  });
}