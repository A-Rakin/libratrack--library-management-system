import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const FINE_PER_DAY = 2.0; // $2 per day overdue
const DEFAULT_BORROW_DAYS = 14; // 14 days borrow period

// POST /api/borrow - borrow a book
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { bookId, memberId, borrowDays } = body;

  if (!bookId || !memberId) {
    return NextResponse.json({ error: "Book ID and Member ID are required" }, { status: 400 });
  }

  const book = await db.book.findUnique({ where: { id: bookId } });
  if (!book) {
    return NextResponse.json({ error: "Book not found" }, { status: 404 });
  }

  if (book.availableCopies <= 0) {
    return NextResponse.json({ error: "No copies available for borrowing" }, { status: 400 });
  }

  const member = await db.member.findUnique({ where: { id: memberId } });
  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Check if member already has this book borrowed
  const existingBorrow = await db.borrowRecord.findFirst({
    where: { bookId, memberId, status: { in: ["borrowed", "overdue"] } },
  });
  if (existingBorrow) {
    return NextResponse.json({ error: "Member already has this book borrowed" }, { status: 400 });
  }

  const borrowDate = new Date();
  const dueDate = new Date(borrowDate);
  dueDate.setDate(dueDate.getDate() + (borrowDays || DEFAULT_BORROW_DAYS));

  const borrowRecord = await db.borrowRecord.create({
    data: {
      bookId,
      memberId,
      borrowDate,
      dueDate,
      status: "borrowed",
    },
  });

  // Decrement available copies
  await db.book.update({
    where: { id: bookId },
    data: { availableCopies: { decrement: 1 } },
  });

  return NextResponse.json(borrowRecord, { status: 201 });
}

// GET /api/borrow - get borrow records
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "";
  const memberId = searchParams.get("memberId") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (memberId) where.memberId = memberId;

  const [records, total] = await Promise.all([
    db.borrowRecord.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { borrowDate: "desc" },
      include: {
        book: { select: { title: true, author: true, isbn: true } },
        member: { select: { name: true, email: true, phone: true } },
      },
    }),
    db.borrowRecord.count({ where }),
  ]);

  // Calculate fines for overdue records
  const recordsWithFines = records.map((record) => {
    if (record.status === "borrowed" && new Date() > new Date(record.dueDate)) {
      const daysOverdue = Math.ceil(
        (new Date().getTime() - new Date(record.dueDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      return {
        ...record,
        fineAmount: daysOverdue * FINE_PER_DAY,
        status: "overdue",
        daysOverdue,
      };
    }
    return record;
  });

  return NextResponse.json({ records: recordsWithFines, total, page, limit });
}