import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

// GET /api/members - list all members with optional search
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const where: Record<string, unknown> = {};
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
      { phone: { contains: search } },
    ];
  }

  const [members, total] = await Promise.all([
    db.member.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    db.member.count({ where }),
  ]);

  return NextResponse.json({ members, total, page, limit });
}

// POST /api/members - create a new member
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, email, phone, address } = body;

  if (!name || !email) {
    return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
  }

  try {
    const member = await db.member.create({
      data: {
        name,
        email,
        phone: phone || "",
        address: address || "",
      },
    });
    return NextResponse.json(member, { status: 201 });
  } catch (error: unknown) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      return NextResponse.json({ error: "A member with this email already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create member" }, { status: 500 });
  }
}

// PUT /api/members - update a member
export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { id, name, email, phone, address } = body;

  if (!id) {
    return NextResponse.json({ error: "Member ID is required" }, { status: 400 });
  }

  try {
    const member = await db.member.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(address !== undefined && { address }),
      },
    });
    return NextResponse.json(member);
  } catch (error: unknown) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      return NextResponse.json({ error: "A member with this email already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to update member" }, { status: 500 });
  }
}

// DELETE /api/members - delete a member
export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Member ID is required" }, { status: 400 });
  }

  const member = await db.member.findUnique({
    where: { id },
    include: { borrowRecords: { where: { status: "borrowed" } } },
  });

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (member.borrowRecords.length > 0) {
    return NextResponse.json(
      { error: "Cannot delete member with active borrow records" },
      { status: 400 }
    );
  }

  await db.member.delete({ where: { id } });
  return NextResponse.json({ success: true });
}