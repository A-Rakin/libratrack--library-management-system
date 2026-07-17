import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

// GET /api/books - list all books with optional search
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const genre = searchParams.get("genre") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const where: Record<string, unknown> = {};
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { author: { contains: search } },
      { isbn: { contains: search } },
    ];
  }
  if (genre) {
    where.genre = genre;
  }

  const [books, total] = await Promise.all([
    db.book.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    db.book.count({ where }),
  ]);

  return NextResponse.json({ books, total, page, limit });
}

// POST /api/books - create a new book
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { title, author, isbn, genre, publishYear, totalCopies, description, coverImage } = body;

  if (!title || !author || !isbn) {
    return NextResponse.json({ error: "Title, author, and ISBN are required" }, { status: 400 });
  }

  try {
    const book = await db.book.create({
      data: {
        title,
        author,
        isbn,
        genre: genre || "General",
        publishYear: publishYear || new Date().getFullYear(),
        totalCopies: totalCopies || 1,
        availableCopies: totalCopies || 1,
        description: description || "",
        coverImage: coverImage || "",
      },
    });
    return NextResponse.json(book, { status: 201 });
  } catch (error: unknown) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      return NextResponse.json({ error: "A book with this ISBN already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create book" }, { status: 500 });
  }
}

// PUT /api/books - update a book
export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { id, title, author, isbn, genre, publishYear, totalCopies, description, coverImage } = body;

  if (!id) {
    return NextResponse.json({ error: "Book ID is required" }, { status: 400 });
  }

  const existingBook = await db.book.findUnique({ where: { id } });
  if (!existingBook) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }

  // Recalculate available copies based on difference
  const borrowedCopies = existingBook.totalCopies - existingBook.availableCopies;
  const newTotal = totalCopies ?? existingBook.totalCopies;
  const newAvailable = Math.max(0, newTotal - borrowedCopies);

  try {
    const book = await db.book.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(author !== undefined && { author }),
        ...(isbn !== undefined && { isbn }),
        ...(genre !== undefined && { genre }),
        ...(publishYear !== undefined && { publishYear }),
        totalCopies: newTotal,
        availableCopies: newAvailable,
        ...(description !== undefined && { description }),
        ...(coverImage !== undefined && { coverImage }),
      },
    });
    return NextResponse.json(book);
  } catch (error: unknown) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      return NextResponse.json({ error: "A book with this ISBN already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to update book" }, { status: 500 });
  }
}

// DELETE /api/books - delete a book
export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Book ID is required" }, { status: 400 });
  }

  const book = await db.book.findUnique({
    where: { id },
    include: { borrowRecords: { where: { status: "borrowed" } } },
  });

  if (!book) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }

  if (book.borrowRecords.length > 0) {
    return NextResponse.json(
      { error: "Cannot delete book with active borrow records" },
      { status: 400 }
    );
  }

  await db.book.delete({ where: { id } });
  return NextResponse.json({ success: true });
}