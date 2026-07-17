"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  BookOpen,
  Loader2,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Book {
  id: string;
  title: string;
  author: string;
  isbn: string;
  genre: string;
  publishYear: number;
  totalCopies: number;
  availableCopies: number;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface BookFormData {
  id?: string;
  title: string;
  author: string;
  isbn: string;
  genre: string;
  publishYear: string;
  totalCopies: string;
  description: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const GENRES = [
  "All",
  "Fiction",
  "Dystopian",
  "Romance",
  "Fantasy",
  "Science Fiction",
  "Non-Fiction",
  "Philosophy",
  "Self-Help",
  "Finance",
] as const;

type GenreKey =
  | "Fiction"
  | "Dystopian"
  | "Romance"
  | "Fantasy"
  | "Science Fiction"
  | "Non-Fiction"
  | "Philosophy"
  | "Self-Help"
  | "Finance"
  | "General";

const GENRE_BADGE_CLASSES: Record<GenreKey, string> = {
  Fiction: "bg-amber-100 text-amber-800 border-amber-200",
  Dystopian: "bg-rose-100 text-rose-800 border-rose-200",
  Romance: "bg-pink-100 text-pink-800 border-pink-200",
  Fantasy: "bg-violet-100 text-violet-800 border-violet-200",
  "Science Fiction": "bg-cyan-100 text-cyan-800 border-cyan-200",
  "Non-Fiction": "bg-emerald-100 text-emerald-800 border-emerald-200",
  Philosophy: "bg-orange-100 text-orange-800 border-orange-200",
  "Self-Help": "bg-teal-100 text-teal-800 border-teal-200",
  Finance: "bg-lime-100 text-lime-800 border-lime-200",
  General: "bg-stone-100 text-stone-800 border-stone-200",
};

const GENRE_ACCENT_CLASSES: Record<GenreKey, string> = {
  Fiction: "bg-amber-400",
  Dystopian: "bg-rose-400",
  Romance: "bg-pink-400",
  Fantasy: "bg-violet-400",
  "Science Fiction": "bg-cyan-400",
  "Non-Fiction": "bg-emerald-400",
  Philosophy: "bg-orange-400",
  "Self-Help": "bg-teal-400",
  Finance: "bg-lime-500",
  General: "bg-stone-400",
};

const GENRE_OPTIONS: GenreKey[] = [
  "Fiction",
  "Dystopian",
  "Romance",
  "Fantasy",
  "Science Fiction",
  "Non-Fiction",
  "Philosophy",
  "Self-Help",
  "Finance",
];

const EMPTY_FORM: BookFormData = {
  title: "",
  author: "",
  isbn: "",
  genre: "",
  publishYear: "",
  totalCopies: "",
  description: "",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getGenreBadgeClass(genre: string): string {
  return GENRE_BADGE_CLASSES[genre as GenreKey] ?? GENRE_BADGE_CLASSES.General;
}

function getGenreAccentClass(genre: string): string {
  return (
    GENRE_ACCENT_CLASSES[genre as GenreKey] ?? GENRE_ACCENT_CLASSES.General
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function BooksTab() {
  // Data state
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeGenre, setActiveGenre] = useState("All");

  // Dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [formData, setFormData] = useState<BookFormData>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof BookFormData, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog state
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce timer ref
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch books ──────────────────────────────────────────────────────────

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (activeGenre !== "All") params.set("genre", activeGenre);
      params.set("page", "1");
      params.set("limit", "50");

      const res = await fetch(`/api/books?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch books");
      const data = await res.json();
      setBooks(data.books ?? data ?? []);
    } catch {
      toast.error("Failed to load books");
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, activeGenre]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  // ── Debounce search ──────────────────────────────────────────────────────

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchInput]);

  // ── Form handlers ────────────────────────────────────────────────────────

  function openAddDialog() {
    setEditingBook(null);
    setFormData(EMPTY_FORM);
    setFormErrors({});
    setFormOpen(true);
  }

  function openEditDialog(book: Book) {
    setEditingBook(book);
    setFormData({
      id: book.id,
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      genre: book.genre,
      publishYear: String(book.publishYear),
      totalCopies: String(book.totalCopies),
      description: book.description ?? "",
    });
    setFormErrors({});
    setFormOpen(true);
  }

  function updateField(field: keyof BookFormData, value: string) {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validateForm(): boolean {
    const errors: Partial<Record<keyof BookFormData, string>> = {};
    if (!formData.title.trim()) errors.title = "Title is required";
    if (!formData.author.trim()) errors.author = "Author is required";
    if (!formData.isbn.trim()) errors.isbn = "ISBN is required";
    if (!formData.genre) errors.genre = "Genre is required";
    if (!formData.publishYear.trim()) {
      errors.publishYear = "Publish year is required";
    } else if (isNaN(Number(formData.publishYear)) || Number(formData.publishYear) < 0) {
      errors.publishYear = "Must be a valid year";
    }
    if (!formData.totalCopies.trim()) {
      errors.totalCopies = "Total copies is required";
    } else if (isNaN(Number(formData.totalCopies)) || Number(formData.totalCopies) < 1) {
      errors.totalCopies = "Must be at least 1";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const isEdit = !!editingBook;
      const method = isEdit ? "PUT" : "POST";
      const payload = {
        ...(isEdit ? { id: editingBook.id } : {}),
        title: formData.title.trim(),
        author: formData.author.trim(),
        isbn: formData.isbn.trim(),
        genre: formData.genre,
        publishYear: Number(formData.publishYear),
        totalCopies: Number(formData.totalCopies),
        description: formData.description.trim() || undefined,
      };

      const res = await fetch("/api/books", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Failed to ${isEdit ? "update" : "create"} book`);
      }

      toast.success(isEdit ? "Book updated successfully" : "Book added successfully");
      setFormOpen(false);
      fetchBooks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  // ── Delete handler ───────────────────────────────────────────────────────

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/books?id=${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to delete book");
      }
      toast.success("Book deleted successfully");
      setDeleteTarget(null);
      fetchBooks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete book");
    } finally {
      setDeleting(false);
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6">
      {/* ── Header Row: Search + Add Button ──────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, author, or ISBN..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={openAddDialog} className="gap-2 shrink-0">
          <Plus className="size-4" />
          Add Book
        </Button>
      </div>

      {/* ── Genre Filter Chips ───────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2">
        {GENRES.map((genre) => {
          const isActive = activeGenre === genre;
          return (
            <button
              key={genre}
              onClick={() => setActiveGenre(genre)}
              className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {genre}
            </button>
          );
        })}
      </div>

      {/* ── Books Grid ───────────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="py-0 gap-0 overflow-hidden">
              <Skeleton className="h-2 w-full" />
              <CardContent className="p-4 flex flex-col gap-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-4 w-12" />
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-2 w-full" />
                <div className="flex justify-end gap-2 pt-2">
                  <Skeleton className="h-8 w-8 rounded-md" />
                  <Skeleton className="h-8 w-8 rounded-md" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-muted p-4 mb-4">
            <BookOpen className="size-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No books found</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            {debouncedSearch || activeGenre !== "All"
              ? "Try adjusting your search or filter to find what you're looking for."
              : "Get started by adding your first book to the library."}
          </p>
          {!debouncedSearch && activeGenre === "All" && (
            <Button onClick={openAddDialog} className="mt-4 gap-2">
              <Plus className="size-4" />
              Add Book
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {books.map((book) => {
            const available = book.availableCopies ?? book.totalCopies - 0;
            const total = book.totalCopies;
            const availabilityPct = total > 0 ? (available / total) * 100 : 0;

            return (
              <motion.div
                key={book.id}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
              >
                <Card className="py-0 gap-0 overflow-hidden h-full">
                  {/* Genre accent bar */}
                  <div
                    className={`h-1.5 w-full ${getGenreAccentClass(book.genre)}`}
                  />
                  <CardContent className="p-4 flex flex-col gap-2.5 flex-1">
                    {/* Title */}
                    <h3 className="font-semibold text-sm leading-tight truncate" title={book.title}>
                      {book.title}
                    </h3>

                    {/* Author */}
                    <p className="text-xs text-muted-foreground truncate" title={book.author}>
                      {book.author}
                    </p>

                    {/* Genre badge + Year */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="secondary"
                        className={`text-[11px] px-2 py-0 border ${getGenreBadgeClass(book.genre)}`}
                      >
                        {book.genre}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {book.publishYear}
                      </span>
                    </div>

                    {/* Availability */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {available} / {total} available
                        </span>
                      </div>
                      <Progress
                        value={availabilityPct}
                        className="h-1.5"
                      />
                    </div>

                    {/* ISBN */}
                    <p className="text-[11px] text-muted-foreground font-mono truncate">
                      ISBN: {book.isbn}
                    </p>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-2 pt-1 mt-auto">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0 text-muted-foreground hover:text-foreground"
                        onClick={() => openEditDialog(book)}
                        aria-label="Edit book"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(book)}
                        aria-label="Delete book"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ── Book Form Dialog (Add / Edit) ────────────────────────────────── */}
      <Dialog open={formOpen} onOpenChange={(open) => {
        if (!open) {
          setFormOpen(false);
          setEditingBook(null);
        }
      }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingBook ? "Edit Book" : "Add New Book"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="book-title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="book-title"
                placeholder="Enter book title"
                value={formData.title}
                onChange={(e) => updateField("title", e.target.value)}
                aria-invalid={!!formErrors.title}
              />
              {formErrors.title && (
                <p className="text-xs text-destructive">{formErrors.title}</p>
              )}
            </div>

            {/* Author */}
            <div className="space-y-2">
              <Label htmlFor="book-author">
                Author <span className="text-destructive">*</span>
              </Label>
              <Input
                id="book-author"
                placeholder="Enter author name"
                value={formData.author}
                onChange={(e) => updateField("author", e.target.value)}
                aria-invalid={!!formErrors.author}
              />
              {formErrors.author && (
                <p className="text-xs text-destructive">{formErrors.author}</p>
              )}
            </div>

            {/* ISBN */}
            <div className="space-y-2">
              <Label htmlFor="book-isbn">
                ISBN <span className="text-destructive">*</span>
              </Label>
              <Input
                id="book-isbn"
                placeholder="e.g. 978-3-16-148410-0"
                value={formData.isbn}
                onChange={(e) => updateField("isbn", e.target.value)}
                aria-invalid={!!formErrors.isbn}
              />
              {formErrors.isbn && (
                <p className="text-xs text-destructive">{formErrors.isbn}</p>
              )}
            </div>

            {/* Genre */}
            <div className="space-y-2">
              <Label htmlFor="book-genre">
                Genre <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.genre}
                onValueChange={(val) => updateField("genre", val)}
              >
                <SelectTrigger id="book-genre" className="w-full">
                  <SelectValue placeholder="Select a genre" />
                </SelectTrigger>
                <SelectContent>
                  {GENRE_OPTIONS.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formErrors.genre && (
                <p className="text-xs text-destructive">{formErrors.genre}</p>
              )}
            </div>

            {/* Publish Year */}
            <div className="space-y-2">
              <Label htmlFor="book-year">
                Publish Year <span className="text-destructive">*</span>
              </Label>
              <Input
                id="book-year"
                type="number"
                placeholder="e.g. 2024"
                value={formData.publishYear}
                onChange={(e) => updateField("publishYear", e.target.value)}
                aria-invalid={!!formErrors.publishYear}
              />
              {formErrors.publishYear && (
                <p className="text-xs text-destructive">
                  {formErrors.publishYear}
                </p>
              )}
            </div>

            {/* Total Copies */}
            <div className="space-y-2">
              <Label htmlFor="book-copies">
                Total Copies <span className="text-destructive">*</span>
              </Label>
              <Input
                id="book-copies"
                type="number"
                min={1}
                placeholder="e.g. 5"
                value={formData.totalCopies}
                onChange={(e) => updateField("totalCopies", e.target.value)}
                aria-invalid={!!formErrors.totalCopies}
              />
              {formErrors.totalCopies && (
                <p className="text-xs text-destructive">
                  {formErrors.totalCopies}
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="book-desc">Description</Label>
              <Textarea
                id="book-desc"
                placeholder="Brief description of the book (optional)"
                value={formData.description}
                onChange={(e) => updateField("description", e.target.value)}
                rows={3}
              />
            </div>

            {/* Submit */}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="gap-2">
                {submitting && <Loader2 className="size-4 animate-spin" />}
                {editingBook ? "Update Book" : "Add Book"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirmation Dialog ───────────────────────────────────── */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Book</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget?.title}
              </span>{" "}
              by {deleteTarget?.author}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90 gap-2"
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}