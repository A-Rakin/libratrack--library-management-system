'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, isPast, differenceInDays } from 'date-fns';
import { toast } from 'sonner';
import {
  BookOpen,
  UserCheck,
  Calendar,
  DollarSign,
  AlertTriangle,
  ArrowRightLeft,
  RotateCcw,
  Clock,
} from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Book {
  id: string;
  title: string;
  author: string;
  isbn: string;
  genre?: string;
  publishYear?: number;
  totalCopies: number;
  availableCopies: number;
}

interface Member {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

interface BorrowRecord {
  id: string;
  bookId: string;
  memberId: string;
  borrowDate: string;
  dueDate: string;
  returnDate: string | null;
  fineAmount: number;
  status: string;
  daysOverdue?: number;
  book: { title: string; author: string; isbn: string };
  member: { name: string; email: string; phone?: string };
}

// ─── Constants ───────────────────────────────────────────────────────────────

const FINE_PER_DAY = 2.0;

// ─── Component ───────────────────────────────────────────────────────────────

export default function BorrowTab() {
  // Data state
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [records, setRecords] = useState<BorrowRecord[]>([]);

  // Loading state
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [borrowing, setBorrowing] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);

  // Form state
  const [selectedBookId, setSelectedBookId] = useState<string>('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [borrowDays, setBorrowDays] = useState('14');

  // Popover open state
  const [bookPopoverOpen, setBookPopoverOpen] = useState(false);
  const [memberPopoverOpen, setMemberPopoverOpen] = useState(false);

  // Return dialog state
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [pendingReturn, setPendingReturn] = useState<BorrowRecord | null>(null);

  // ─── Data Fetching ───────────────────────────────────────────────────────

  const fetchBooks = useCallback(async () => {
    try {
      const res = await fetch('/api/books?limit=100');
      if (!res.ok) throw new Error('Failed to fetch books');
      const data = await res.json();
      setBooks(data.books ?? []);
    } catch {
      toast.error('Failed to load books');
    } finally {
      setLoadingBooks(false);
    }
  }, []);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch('/api/members?limit=100');
      if (!res.ok) throw new Error('Failed to fetch members');
      const data = await res.json();
      setMembers(data.members ?? []);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoadingMembers(false);
    }
  }, []);

  const fetchRecords = useCallback(async () => {
    try {
      const res = await fetch('/api/borrow');
      if (!res.ok) throw new Error('Failed to fetch borrow records');
      const data = await res.json();
      setRecords(data.records ?? []);
    } catch {
      toast.error('Failed to load borrow records');
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    fetchBooks();
    fetchMembers();
    fetchRecords();
  }, [fetchBooks, fetchMembers, fetchRecords]);

  // ─── Derived Data ─────────────────────────────────────────────────────────

  const availableBooks = books.filter((b) => b.availableCopies > 0);

  const activeRecords = records.filter(
    (r) => r.status === 'borrowed' || r.status === 'overdue'
  );

  const totalActive = activeRecords.filter((r) => r.status === 'borrowed').length;
  const totalOverdue = activeRecords.filter((r) => r.status === 'overdue').length;
  const totalOutstandingFines = activeRecords.reduce(
    (sum, r) => sum + (r.fineAmount || 0),
    0
  );

  const selectedBook = books.find((b) => b.id === selectedBookId);
  const selectedMember = members.find((m) => m.id === selectedMemberId);

  // ─── Handlers ────────────────────────────────────────────────────────────

  const handleBorrow = async () => {
    if (!selectedBookId || !selectedMemberId) return;
    setBorrowing(true);
    try {
      const res = await fetch('/api/borrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: selectedBookId,
          memberId: selectedMemberId,
          borrowDays: parseInt(borrowDays),
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to borrow book');
      }
      toast.success('Book borrowed successfully!', {
        description: `"${selectedBook?.title}" borrowed by ${selectedMember?.name}`,
      });
      // Reset form
      setSelectedBookId('');
      setSelectedMemberId('');
      setBorrowDays('14');
      // Refresh data
      fetchBooks();
      fetchRecords();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to borrow book';
      toast.error(message);
    } finally {
      setBorrowing(false);
    }
  };

  const handleReturnClick = (record: BorrowRecord) => {
    if (record.status === 'overdue') {
      setPendingReturn(record);
      setReturnDialogOpen(true);
    } else {
      performReturn(record.id);
    }
  };

  const performReturn = async (recordId: string) => {
    setReturningId(recordId);
    try {
      const res = await fetch('/api/return', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recordId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to return book');
      }
      const data = await res.json();
      const fineMsg =
        data.fineAmount > 0
          ? ` Fine: $${data.fineAmount.toFixed(2)}`
          : '';
      toast.success('Book returned successfully!', {
        description: fineMsg || 'No fine applied.',
      });
      fetchBooks();
      fetchRecords();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to return book';
      toast.error(message);
    } finally {
      setReturningId(null);
    }
  };

  const confirmOverdueReturn = () => {
    if (pendingReturn) {
      performReturn(pendingReturn.id);
      setReturnDialogOpen(false);
      setPendingReturn(null);
    }
  };

  // ─── Helpers ──────────────────────────────────────────────────────────────

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'MMM dd, yyyy');
    } catch {
      return dateStr;
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* ── Left: Borrow a Book ────────────────────────────────────────── */}
      <Card className="flex flex-col">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
              <BookOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <CardTitle className="text-lg">Borrow a Book</CardTitle>
              <CardDescription>
                Select a book and member to create a new borrow record
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 flex-1">
          {/* Book Selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">
              Book <span className="text-rose-500">*</span>
            </label>
            {loadingBooks ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <Popover open={bookPopoverOpen} onOpenChange={setBookPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={bookPopoverOpen}
                    className="w-full justify-between font-normal"
                  >
                    {selectedBook
                      ? `${selectedBook.title} — ${selectedBook.author}`
                      : 'Search and select a book...'}
                    <BookOpen className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search books by title or author..." />
                    <CommandList>
                      <CommandEmpty>No available books found.</CommandEmpty>
                      <CommandGroup>
                        {availableBooks.map((book) => (
                          <CommandItem
                            key={book.id}
                            value={`${book.title} ${book.author}`}
                            onSelect={() => {
                              setSelectedBookId(book.id);
                              setBookPopoverOpen(false);
                            }}
                          >
                            <BookOpen className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">{book.title}</span>
                              <span className="text-xs text-muted-foreground">
                                {book.author}
                              </span>
                            </div>
                            <Badge
                              variant="secondary"
                              className="ml-auto text-xs shrink-0"
                            >
                              {book.availableCopies} left
                            </Badge>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            )}
          </div>

          {/* Member Selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">
              Member <span className="text-rose-500">*</span>
            </label>
            {loadingMembers ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <Popover
                open={memberPopoverOpen}
                onOpenChange={setMemberPopoverOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={memberPopoverOpen}
                    className="w-full justify-between font-normal"
                  >
                    {selectedMember
                      ? `${selectedMember.name} — ${selectedMember.email}`
                      : 'Search and select a member...'}
                    <UserCheck className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search members by name or email..." />
                    <CommandList>
                      <CommandEmpty>No members found.</CommandEmpty>
                      <CommandGroup>
                        {members.map((member) => (
                          <CommandItem
                            key={member.id}
                            value={`${member.name} ${member.email}`}
                            onSelect={() => {
                              setSelectedMemberId(member.id);
                              setMemberPopoverOpen(false);
                            }}
                          >
                            <UserCheck className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">{member.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {member.email}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            )}
          </div>

          {/* Borrow Duration */}
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">Borrow Duration</label>
            <Select value={borrowDays} onValueChange={setBorrowDays}>
              <SelectTrigger className="w-full">
                <Calendar className="mr-2 h-4 w-4 text-muted-foreground" />
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 days</SelectItem>
                <SelectItem value="14">14 days</SelectItem>
                <SelectItem value="21">21 days</SelectItem>
                <SelectItem value="30">30 days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Borrow Button */}
          <div className="mt-auto pt-2">
            <Button
              className="w-full"
              size="lg"
              disabled={!selectedBookId || !selectedMemberId || borrowing}
              onClick={handleBorrow}
            >
              {borrowing ? (
                <RotateCcw className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ArrowRightLeft className="mr-2 h-4 w-4" />
              )}
              {borrowing ? 'Borrowing...' : 'Borrow Book'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Right: Return a Book ───────────────────────────────────────── */}
      <Card className="flex flex-col">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <RotateCcw className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <CardTitle className="text-lg">Return a Book</CardTitle>
              <CardDescription>
                Manage active borrows and process returns
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 flex-1">
          {loadingRecords ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full rounded-lg" />
              ))}
            </div>
          ) : activeRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center flex-1">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                <BookOpen className="h-7 w-7 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-sm font-semibold">No Active Borrows</h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-xs">
                There are currently no active borrow records. All books have been returned.
              </p>
            </div>
          ) : (
            <>
              {/* Active Records List */}
              <div className="flex flex-col gap-3 max-h-[400px] overflow-y-auto pr-1">
                <AnimatePresence mode="popLayout">
                  {activeRecords.map((record) => {
                    const isOverdue = record.status === 'overdue';
                    const dueDate = new Date(record.dueDate);
                    const isDuePast = isPast(dueDate);
                    const daysOverdue = isDuePast
                      ? Math.max(0, differenceInDays(new Date(), dueDate))
                      : 0;
                    const fine = isOverdue ? daysOverdue * FINE_PER_DAY : 0;

                    return (
                      <motion.div
                        key={record.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.25 }}
                      >
                        <div
                          className={`rounded-lg border p-4 transition-colors ${
                            isOverdue
                              ? 'border-rose-200 bg-rose-50/50 dark:border-rose-900/40 dark:bg-rose-950/20'
                              : 'border-border bg-card'
                          }`}
                        >
                          {/* Header Row */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-semibold leading-tight truncate">
                                {record.book.title}
                              </h4>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                by {record.book.author}
                              </p>
                            </div>
                            {isOverdue ? (
                              <Badge className="shrink-0 animate-pulse bg-rose-500 hover:bg-rose-600 text-white border-0">
                                <AlertTriangle className="mr-1 h-3 w-3" />
                                Overdue
                              </Badge>
                            ) : (
                              <Badge
                                variant="secondary"
                                className="shrink-0 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                              >
                                Active
                              </Badge>
                            )}
                          </div>

                          <Separator className="my-3" />

                          {/* Details */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                              <UserCheck className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{record.member.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              <span>Borrowed: {formatDate(record.borrowDate)}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Calendar className="h-3.5 w-3.5 shrink-0" />
                              <span>Due: {formatDate(record.dueDate)}</span>
                            </div>
                            {isOverdue && (
                              <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>{daysOverdue} day{daysOverdue !== 1 ? 's' : ''} overdue</span>
                              </div>
                            )}
                          </div>

                          {/* Fine display */}
                          {isOverdue && fine > 0 && (
                            <div className="mt-3 flex items-center gap-2 rounded-md bg-rose-100 px-3 py-2 dark:bg-rose-950/40">
                              <DollarSign className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                              <span className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                                Fine: ${fine.toFixed(2)}
                              </span>
                              <span className="text-xs text-rose-500 dark:text-rose-400 ml-1">
                                (${FINE_PER_DAY.toFixed(0)}/day × {daysOverdue} days)
                              </span>
                            </div>
                          )}

                          {/* Return Button */}
                          <div className="mt-3">
                            <Button
                              size="sm"
                              variant={isOverdue ? 'destructive' : 'outline'}
                              className="w-full sm:w-auto"
                              disabled={returningId === record.id}
                              onClick={() => handleReturnClick(record)}
                            >
                              {returningId === record.id ? (
                                <RotateCcw className="mr-2 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="mr-2 h-3.5 w-3.5" />
                              )}
                              {returningId === record.id
                                ? 'Processing...'
                                : 'Return Book'}
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {/* Summary Section */}
              <Separator className="mt-auto" />
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border bg-emerald-50/50 p-3 text-center dark:bg-emerald-950/20 dark:border-emerald-900/40">
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                    {totalActive}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Active Borrows</p>
                </div>
                <div className="rounded-lg border bg-amber-50/50 p-3 text-center dark:bg-amber-950/20 dark:border-amber-900/40">
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                    {totalOverdue}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Overdue</p>
                </div>
                <div
                  className={`rounded-lg border p-3 text-center ${
                    totalOutstandingFines > 0
                      ? 'bg-rose-50/50 dark:bg-rose-950/20 dark:border-rose-900/40'
                      : 'bg-muted/50 dark:bg-muted/20'
                  }`}
                >
                  <p
                    className={`text-2xl font-bold ${
                      totalOutstandingFines > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-muted-foreground'
                    }`}
                  >
                    ${totalOutstandingFines.toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Outstanding Fines
                  </p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Overdue Return Confirmation Dialog ────────────────────────── */}
      <AlertDialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-500" />
              Confirm Return with Fine
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2">
                <p>
                  This book is overdue. A fine will be applied upon return.
                </p>
                {pendingReturn && (
                  <div className="rounded-lg border bg-rose-50 p-4 dark:bg-rose-950/30 dark:border-rose-900/40">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Book</span>
                        <span className="font-medium">{pendingReturn.book.title}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Member</span>
                        <span className="font-medium">{pendingReturn.member.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Due Date</span>
                        <span>{formatDate(pendingReturn.dueDate)}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground font-medium">
                          Total Fine
                        </span>
                        <span className="text-lg font-bold text-rose-700 dark:text-rose-400">
                          ${pendingReturn.fineAmount?.toFixed(2) ?? '0.00'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setReturnDialogOpen(false);
                setPendingReturn(null);
              }}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmOverdueReturn}
              className="bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-600"
            >
              Confirm Return
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}