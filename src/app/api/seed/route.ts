import { db } from "@/lib/db";
import { NextResponse } from "next/server";

// POST /api/seed - seed the database with sample data
export async function POST() {
  // Check if data already exists
  const existingBooks = await db.book.count();
  if (existingBooks > 0) {
    return NextResponse.json({ message: "Database already has data", seeded: false });
  }

  const books = [
    { title: "To Kill a Mockingbird", author: "Harper Lee", isbn: "978-0061120084", genre: "Fiction", publishYear: 1960, totalCopies: 5, description: "A classic novel about racial injustice in the Deep South." },
    { title: "1984", author: "George Orwell", isbn: "978-0451524935", genre: "Dystopian", publishYear: 1949, totalCopies: 4, description: "A dystopian social science fiction novel and cautionary tale." },
    { title: "The Great Gatsby", author: "F. Scott Fitzgerald", isbn: "978-0743273565", genre: "Fiction", publishYear: 1925, totalCopies: 3, description: "A story of the mysteriously wealthy Jay Gatsby and his love for Daisy Buchanan." },
    { title: "Pride and Prejudice", author: "Jane Austen", isbn: "978-0141439518", genre: "Romance", publishYear: 1813, totalCopies: 4, description: "A witty comedy of manners that follows the turbulent relationship between Elizabeth Bennet and Mr. Darcy." },
    { title: "The Catcher in the Rye", author: "J.D. Salinger", isbn: "978-0316769488", genre: "Fiction", publishYear: 1951, totalCopies: 3, description: "A story of teenage rebellion and alienation." },
    { title: "Brave New World", author: "Aldous Huxley", isbn: "978-0060850524", genre: "Dystopian", publishYear: 1932, totalCopies: 3, description: "A novel depicting a future society governed by technology and conditioning." },
    { title: "The Hobbit", author: "J.R.R. Tolkien", isbn: "978-0547928227", genre: "Fantasy", publishYear: 1937, totalCopies: 6, description: "A fantasy novel about the adventures of Bilbo Baggins." },
    { title: "Fahrenheit 451", author: "Ray Bradbury", isbn: "978-1451673319", genre: "Dystopian", publishYear: 1953, totalCopies: 3, description: "A dystopian novel about a future where books are banned." },
    { title: "Jane Eyre", author: "Charlotte Brontë", isbn: "978-0141441146", genre: "Romance", publishYear: 1847, totalCopies: 3, description: "A coming-of-age story that follows the emotions and experiences of its eponymous heroine." },
    { title: "Dune", author: "Frank Herbert", isbn: "978-0441172719", genre: "Science Fiction", publishYear: 1965, totalCopies: 4, description: "An epic science fiction novel set in the distant future." },
    { title: "The Alchemist", author: "Paulo Coelho", isbn: "978-0062315007", genre: "Philosophy", publishYear: 1988, totalCopies: 5, description: "A novel about a shepherd boy's journey to discover his personal legend." },
    { title: "Sapiens", author: "Yuval Noah Harari", isbn: "978-0062316097", genre: "Non-Fiction", publishYear: 2011, totalCopies: 4, description: "A brief history of humankind exploring how Homo sapiens came to dominate the world." },
    { title: "The Lord of the Rings", author: "J.R.R. Tolkien", isbn: "978-0618640157", genre: "Fantasy", publishYear: 1954, totalCopies: 3, description: "An epic high-fantasy novel about the quest to destroy the One Ring." },
    { title: "Atomic Habits", author: "James Clear", isbn: "978-0735211292", genre: "Self-Help", publishYear: 2018, totalCopies: 6, description: "An easy and proven way to build good habits and break bad ones." },
    { title: "The Psychology of Money", author: "Morgan Housel", isbn: "978-0857197689", genre: "Finance", publishYear: 2020, totalCopies: 4, description: "Timeless lessons on wealth, greed, and happiness." },
  ];

  const members = [
    { name: "Alice Johnson", email: "alice@example.com", phone: "555-0101", address: "123 Oak Street" },
    { name: "Bob Smith", email: "bob@example.com", phone: "555-0102", address: "456 Maple Avenue" },
    { name: "Carol Williams", email: "carol@example.com", phone: "555-0103", address: "789 Pine Road" },
    { name: "David Brown", email: "david@example.com", phone: "555-0104", address: "321 Elm Lane" },
    { name: "Eva Martinez", email: "eva@example.com", phone: "555-0105", address: "654 Cedar Drive" },
    { name: "Frank Lee", email: "frank@example.com", phone: "555-0106", address: "987 Birch Court" },
    { name: "Grace Kim", email: "grace@example.com", phone: "555-0107", address: "147 Walnut Way" },
    { name: "Henry Davis", email: "henry@example.com", phone: "555-0108", address: "258 Spruce Blvd" },
  ];

  const createdBooks = await Promise.all(
    books.map((book) =>
      db.book.create({
        data: {
          ...book,
          availableCopies: book.totalCopies,
        },
      })
    )
  );

  const createdMembers = await Promise.all(
    members.map((member) => db.member.create({ data: member }))
  );

  // Create some sample borrow records
  const borrowRecords = [
    { bookIndex: 0, memberIndex: 0, daysAgo: 5, status: "borrowed" as const },
    { bookIndex: 1, memberIndex: 1, daysAgo: 20, status: "borrowed" as const }, // overdue
    { bookIndex: 2, memberIndex: 2, daysAgo: 30, status: "returned" as const, returnedDaysAgo: 25 },
    { bookIndex: 3, memberIndex: 3, daysAgo: 3, status: "borrowed" as const },
    { bookIndex: 6, memberIndex: 4, daysAgo: 25, status: "returned" as const, returnedDaysAgo: 20 }, // overdue return
    { bookIndex: 4, memberIndex: 5, daysAgo: 10, status: "borrowed" as const },
    { bookIndex: 9, memberIndex: 6, daysAgo: 2, status: "borrowed" as const },
    { bookIndex: 13, memberIndex: 7, daysAgo: 15, status: "returned" as const, returnedDaysAgo: 12 },
  ];

  const FINE_PER_DAY = 2.0;

  for (const rec of borrowRecords) {
    const borrowDate = new Date();
    borrowDate.setDate(borrowDate.getDate() - rec.daysAgo);
    const dueDate = new Date(borrowDate);
    dueDate.setDate(dueDate.getDate() + 14);

    const returnDate = rec.returnedDaysAgo
      ? (() => {
          const d = new Date();
          d.setDate(d.getDate() - rec.returnedDaysAgo);
          return d;
        })()
      : null;

    let fineAmount = 0;
    let status = rec.status;

    if (returnDate && returnDate > dueDate) {
      const daysOverdue = Math.ceil(
        (returnDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      fineAmount = daysOverdue * FINE_PER_DAY;
    }

    await db.borrowRecord.create({
      data: {
        bookId: createdBooks[rec.bookIndex].id,
        memberId: createdMembers[rec.memberIndex].id,
        borrowDate,
        dueDate,
        returnDate,
        fineAmount,
        status,
      },
    });

    if (status === "borrowed") {
      await db.book.update({
        where: { id: createdBooks[rec.bookIndex].id },
        data: { availableCopies: { decrement: 1 } },
      });
    }
  }

  return NextResponse.json({
    message: "Database seeded successfully",
    seeded: true,
    booksCount: createdBooks.length,
    membersCount: createdMembers.length,
  });
}