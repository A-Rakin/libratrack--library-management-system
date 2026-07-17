import { db } from "@/lib/db";
import { NextResponse } from "next/server";

const FINE_PER_DAY = 2.0;

// GET /api/stats - get library statistics
export async function GET() {
  const [
    totalBooks,
    totalMembers,
    activeBorrows,
    overdueRecords,
    totalFinesCollected,
    genreStats,
    recentBorrows,
  ] = await Promise.all([
    db.book.count(),
    db.member.count(),
    db.borrowRecord.count({ where: { status: "borrowed" } }),
    db.borrowRecord.findMany({
      where: { status: { in: ["borrowed", "overdue"] } },
    }),
    db.borrowRecord.aggregate({
      where: { status: "returned", fineAmount: { gt: 0 } },
      _sum: { fineAmount: true },
    }),
    db.book.groupBy({
      by: ["genre"],
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 6,
    }),
    db.borrowRecord.findMany({
      take: 5,
      orderBy: { borrowDate: "desc" },
      include: {
        book: { select: { title: true, author: true } },
        member: { select: { name: true } },
      },
    }),
  ]);

  // Calculate overdue count and total outstanding fines
  const now = new Date();
  let overdueCount = 0;
  let totalOutstandingFines = 0;

  for (const record of overdueRecords) {
    if (new Date(record.dueDate) < now) {
      overdueCount++;
      const daysOverdue = Math.ceil(
        (now.getTime() - new Date(record.dueDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      totalOutstandingFines += daysOverdue * FINE_PER_DAY;
    }
  }

  // Monthly borrow stats (last 6 months)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const monthlyBorrows = await db.borrowRecord.groupBy({
    by: ["borrowDate"],
    where: { borrowDate: { gte: sixMonthsAgo } },
    _count: { id: true },
  });

  // Group by month
  const monthlyData: { month: string; count: number }[] = [];
  const monthMap: Record<string, number> = {};
  for (const item of monthlyBorrows) {
    const dateKey = new Date(item.borrowDate).toLocaleString("default", {
      month: "short",
      year: "2-digit",
    });
    monthMap[dateKey] = (monthMap[dateKey] || 0) + item._count.id;
  }
  for (const [month, count] of Object.entries(monthMap)) {
    monthlyData.push({ month, count });
  }

  return NextResponse.json({
    totalBooks,
    totalMembers,
    activeBorrows,
    overdueCount,
    totalFinesCollected: totalFinesCollected._sum.fineAmount || 0,
    totalOutstandingFines: Math.round(totalOutstandingFines * 100) / 100,
    genreStats: genreStats.map((g) => ({ genre: g.genre, count: g._count.id })),
    recentBorrows,
    monthlyData,
  });
}