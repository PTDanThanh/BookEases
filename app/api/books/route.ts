import { NextResponse } from "next/server";

import { connectMongoDB } from "@/lib/mongodb";
import Book from "@/models/book";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectMongoDB();

    const books = await Book.find({})
      .select({
        title: 1,
        slug: 1,
        author: 1,
        illustrator: 1,
        description: 1,
        coverImage: 1,
        language: 1,
        categories: 1,
      })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: books,
    });
  } catch (error) {
    console.error("GET /api/books:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Không thể lấy danh sách sách",
        error:
          process.env.NODE_ENV === "development" &&
            error instanceof Error
            ? error.message
            : undefined,
      },
      { status: 500 },
    );
  }
}