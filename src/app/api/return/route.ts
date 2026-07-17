import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

const FINE_PER_DAY = 2.0;

// POST /api/return - return a borrowed book
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { recordId } = body;

  if (!recordId) {
    return NextResponse.json({ error: "Borrow record ID is required" }, { status: 400 });
  }

  const record = await db.borrowRecord.findUnique({
    where: { id: recordId },
    include: { book: true },
  });

  if (!record) {
    return NextResponse.json({ error: "Borrow record not found" }, { status: 404 });
  }

  if (record.status === "returned") {
    return NextResponse.json({ error: "Book has already been returned" }, { status: 400 });
  }

  const returnDate = new Date();
  let fineAmount = 0;

  // Calculate fine if overdue
  if (returnDate > new Date(record.dueDate)) {
    const daysOverdue = Math.ceil(
      (returnDate.getTime() - new Date(record.dueDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    fineAmount = daysOverdue * FINE_PER_DAY;
  }

  // Update the borrow record
  const updatedRecord = await db.borrowRecord.update({
    where: { id: recordId },
    data: {
      returnDate,
      fineAmount,
      status: "returned",
    },
  });

  // Increment available copies
  await db.book.update({
    where: { id: record.bookId },
    data: { availableCopies: { increment: 1 } },
  });

  return NextResponse.json({
    ...updatedRecord,
    fineAmount: Math.round(fineAmount * 100) / 100,
  });
}