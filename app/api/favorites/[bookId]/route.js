import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth/require-auth";
import { requireSameOrigin } from "@/lib/auth/csrf";
import { ApiError, json, route } from "@/lib/auth/http";

export const runtime = "nodejs";

async function getContext(params) {
  const { user } = await requireAuth();
  const { bookId } = await params;

  if (!/^[a-f0-9]{24}$/i.test(bookId)) {
    throw new ApiError(
      400,
      "INVALID_BOOK_ID",
      "Mã sách không hợp lệ.",
    );
  }

  await connectDB();

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Chưa kết nối MongoDB.");
  }

  return {
    db,
    userId: new mongoose.Types.ObjectId(String(user._id)),
    bookId: new mongoose.Types.ObjectId(bookId),
  };
}

export async function GET(_request, { params }) {
  return route(async () => {
    const { db, userId, bookId } = await getContext(params);

    const favorite = await db
      .collection("bookease_favorites")
      .findOne(
        { userId, bookId },
        { projection: { _id: 1 } },
      );

    return json({
      success: true,
      data: { saved: favorite !== null },
    });
  });
}

export async function POST(request, { params }) {
  return route(async () => {
    requireSameOrigin(request);

    const { db, userId, bookId } = await getContext(params);

    const book = await db.collection("books").findOne(
      { _id: bookId },
      { projection: { _id: 1 } },
    );

    if (!book) {
      throw new ApiError(
        404,
        "BOOK_NOT_FOUND",
        "Không tìm thấy sách.",
      );
    }

    try {
      await db.collection("bookease_favorites").updateOne(
        { userId, bookId },
        {
          $setOnInsert: {
            userId,
            bookId,
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if (
        !(error instanceof mongoose.mongo.MongoServerError) ||
        error.code !== 11000
      ) {
        throw error;
      }
    }

    return json({
      success: true,
      message: "Đã lưu sách yêu thích.",
    });
  });
}

export async function DELETE(request, { params }) {
  return route(async () => {
    requireSameOrigin(request);

    const { db, userId, bookId } = await getContext(params);

    await db
      .collection("bookease_favorites")
      .deleteOne({ userId, bookId });

    return json({
      success: true,
      message: "Đã bỏ lưu sách.",
    });
  });
}