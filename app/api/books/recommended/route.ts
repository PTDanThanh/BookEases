
import { connectMongoDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth/require-auth";
import { json, route } from "@/lib/auth/http";
import Book from "@/models/book";

export const dynamic = "force-dynamic";

export async function GET() {
  return route(async () => {
    const { user } = await requireAuth();
    const categories = user.favoriteCategories ?? [];

    if (categories.length === 0) {
      return json({ success: true, data: [] });
    }

    await connectMongoDB();

    const books = await Book.find({
      categories: { $in: categories },
    })
      .select({
        title: 1,
        slug: 1,
        author: 1,
        description: 1,
        coverImage: 1,
        language: 1,
        categories: 1,
      })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();

    return json({ success: true, data: books });
  });
}
