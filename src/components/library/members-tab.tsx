'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UserPlus,
  Search,
  Pencil,
  Trash2,
  ChevronDown,
  Users,
  BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Card, CardContent } from '@/components/ui/card';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Member {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
  updatedAt: string;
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
}

// ─── Constants ───────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  'bg-amber-500',
  'bg-emerald-500',
  'bg-rose-500',
  'bg-violet-500',
  'bg-sky-500',
  'bg-orange-500',
  'bg-teal-500',
  'bg-cyan-500',
];

function getAvatarColor(index: number): string {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'borrowed':
      return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-emerald-200">Borrowed</Badge>;
    case 'overdue':
      return <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-rose-200">Overdue</Badge>;
    case 'returned':
      return <Badge className="bg-zinc-100 text-zinc-600 hover:bg-zinc-100 border-zinc-200">Returned</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function MembersTab() {
  // ── State ──
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Expansion state: map of memberId -> { open, records, loading }
  const [expandedMembers, setExpandedMembers] = useState<
    Record<string, { open: boolean; records: BorrowRecord[]; loading: boolean }>
  >({});

  // Active borrows cache
  const [activeBorrows, setActiveBorrows] = useState<Record<string, number>>({});

  // ── Debounce search ──
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // ── Fetch members ──
  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: '1', limit: '50' });
      if (debouncedSearch) params.set('search', debouncedSearch);
      const res = await fetch(`/api/members?${params}`);
      if (!res.ok) throw new Error('Failed to fetch members');
      const data = await res.json();
      setMembers(data.members || []);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // ── Fetch active borrows for all visible members ──
  const fetchActiveBorrows = useCallback(async (memberList: Member[]) => {
    const counts: Record<string, number> = {};
    await Promise.all(
      memberList.map(async (m) => {
        try {
          const res = await fetch(
            `/api/borrow?memberId=${m.id}&status=borrowed&page=1&limit=1`
          );
          if (res.ok) {
            const data = await res.json();
            counts[m.id] = data.total || 0;
          }
        } catch {
          // silently skip
        }
      })
    );
    setActiveBorrows(counts);
  }, []);

  useEffect(() => {
    if (members.length > 0) {
      fetchActiveBorrows(members);
    } else {
      setActiveBorrows({});
    }
  }, [members, fetchActiveBorrows]);

  // ── Dialog open / close ──
  function openAddDialog() {
    setEditingMember(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormAddress('');
    setFormErrors({});
    setDialogOpen(true);
  }

  function openEditDialog(member: Member) {
    setEditingMember(member);
    setFormName(member.name);
    setFormEmail(member.email);
    setFormPhone(member.phone);
    setFormAddress(member.address);
    setFormErrors({});
    setDialogOpen(true);
  }

  // ── Validate form ──
  function validateForm(): boolean {
    const errors: Record<string, string> = {};
    if (!formName.trim()) errors.name = 'Name is required';
    if (!formEmail.trim()) {
      errors.email = 'Email is required';
    } else if (!isValidEmail(formEmail)) {
      errors.email = 'Invalid email format';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  // ── Submit form ──
  async function handleSubmit() {
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      const body = {
        name: formName.trim(),
        email: formEmail.trim(),
        phone: formPhone.trim(),
        address: formAddress.trim(),
      };

      let res: Response;
      if (editingMember) {
        res = await fetch('/api/members', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingMember.id, ...body }),
        });
      } else {
        res = await fetch('/api/members', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      }

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Operation failed');
      }

      toast.success(editingMember ? 'Member updated successfully' : 'Member added successfully');
      setDialogOpen(false);
      fetchMembers();
    } catch (err) {
      toast.error((err as Error).message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Delete member ──
  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/members?id=${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete member');
      }
      toast.success('Member deleted successfully');
      setDeleteTarget(null);
      fetchMembers();
    } catch (err) {
      toast.error((err as Error).message || 'Failed to delete member');
    } finally {
      setDeleting(false);
    }
  }

  // ── Toggle member expansion ──
  async function toggleMemberExpansion(memberId: string) {
    setExpandedMembers((prev) => {
      const current = prev[memberId];
      // If already open, close it
      if (current?.open) {
        return { ...prev, [memberId]: { ...current, open: false } };
      }
      // If loading or loaded, just open
      if (current) {
        return { ...prev, [memberId]: { ...current, open: true } };
      }
      // Start loading
      return {
        ...prev,
        [memberId]: { open: true, records: [], loading: true },
      };
    });

    // Only fetch if we don't have records yet
    const existing = expandedMembers[memberId];
    if (!existing || existing.records.length === 0) {
      try {
        const res = await fetch(`/api/borrow?memberId=${memberId}&page=1&limit=50`);
        if (res.ok) {
          const data = await res.json();
          setExpandedMembers((prev) => ({
            ...prev,
            [memberId]: { open: true, records: data.records || [], loading: false },
          }));
        }
      } catch {
        setExpandedMembers((prev) => ({
          ...prev,
          [memberId]: { open: true, records: [], loading: false },
        }));
      }
    }
  }

  // ── Render helpers ──

  function renderSkeletonRows() {
    return Array.from({ length: 5 }).map((_, i) => (
      <TableRow key={i}>
        <TableCell><Skeleton className="h-9 w-9 rounded-full" /></TableCell>
        <TableCell><Skeleton className="h-4 w-32" /></TableCell>
        <TableCell><Skeleton className="h-4 w-44" /></TableCell>
        <TableCell><Skeleton className="h-4 w-28" /></TableCell>
        <TableCell><Skeleton className="h-4 w-16" /></TableCell>
        <TableCell><Skeleton className="h-8 w-20" /></TableCell>
      </TableRow>
    ));
  }

  function renderEmptyState() {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center py-16 text-center"
      >
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 mb-4">
          <Users className="h-10 w-10 text-amber-600" />
        </div>
        <h3 className="text-lg font-semibold text-zinc-900 mb-1">
          {search ? 'No members found' : 'No members yet'}
        </h3>
        <p className="text-sm text-zinc-500 max-w-sm">
          {search
            ? `No members match "${search}". Try adjusting your search terms.`
            : 'Get started by adding your first library member.'}
        </p>
        {!search && (
          <Button onClick={openAddDialog} className="mt-4 bg-amber-600 hover:bg-amber-700">
            <UserPlus className="h-4 w-4 mr-2" />
            Add Member
          </Button>
        )}
      </motion.div>
    );
  }

  function renderBorrowHistory(memberId: string) {
    const state = expandedMembers[memberId];
    if (!state?.open) return null;

    return (
      <TableCell colSpan={6} className="p-0 border-0">
        <div className="bg-zinc-50 border-t border-zinc-100 px-4 py-3 md:px-8 md:py-4">
          <h4 className="text-sm font-semibold text-zinc-700 mb-3 flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Borrowing History
          </h4>
          {state.loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-md" />
              ))}
            </div>
          ) : state.records.length === 0 ? (
            <p className="text-sm text-zinc-400 py-4 text-center">No borrowing history</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {state.records.map((record) => (
                <motion.div
                  key={record.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white rounded-lg border border-zinc-200 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-zinc-800 truncate">
                      {record.book.title}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Borrowed: {formatDate(record.borrowDate)} &middot; Due: {formatDate(record.dueDate)}
                    </p>
                    {record.returnDate && (
                      <p className="text-xs text-zinc-400">
                        Returned: {formatDate(record.returnDate)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {record.fineAmount > 0 && (
                      <span className="text-xs font-medium text-rose-600">
                        ${record.fineAmount.toFixed(2)} fine
                      </span>
                    )}
                    {getStatusBadge(record.status)}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </TableCell>
    );
  }

  function renderDesktopTable() {
    return (
      <div className="hidden md:block overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">Avatar</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="text-center">Active Borrows</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              renderSkeletonRows()
            ) : members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>{renderEmptyState()}</TableCell>
              </TableRow>
            ) : (
              <AnimatePresence>
                {members.map((member, index) => (
                  <Collapsible
                    key={member.id}
                    open={expandedMembers[member.id]?.open}
                    onOpenChange={() => toggleMemberExpansion(member.id)}
                  >
                    <CollapsibleTrigger asChild>
                      <TableRow
                        className="cursor-pointer hover:bg-zinc-50 transition-colors group"
                        onClick={() => toggleMemberExpansion(member.id)}
                      >
                        <TableCell>
                          <Avatar className="h-9 w-9">
                            <AvatarFallback
                              className={`${getAvatarColor(index)} text-white text-xs font-bold`}
                            >
                              {getInitials(member.name)}
                            </AvatarFallback>
                          </Avatar>
                        </TableCell>
                        <TableCell className="font-semibold text-zinc-900">{member.name}</TableCell>
                        <TableCell className="text-zinc-600">{member.email}</TableCell>
                        <TableCell className="text-zinc-600">{member.phone || '—'}</TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center justify-center h-6 min-w-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold px-2">
                            {activeBorrows[member.id] ?? '—'}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-zinc-500 hover:text-amber-600 hover:bg-amber-50"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDialog(member);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-zinc-500 hover:text-rose-600 hover:bg-rose-50"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(member);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    </CollapsibleTrigger>
                    <CollapsibleContent asChild>
                      {renderBorrowHistory(member.id)}
                    </CollapsibleContent>
                  </Collapsible>
                ))}
              </AnimatePresence>
            )}
          </TableBody>
        </Table>
      </div>
    );
  }

  function renderMobileCards() {
    if (loading) {
      return (
        <div className="md:hidden space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      );
    }

    if (members.length === 0) {
      return <div className="md:hidden">{renderEmptyState()}</div>;
    }

    return (
      <div className="md:hidden space-y-3">
        <AnimatePresence>
          {members.map((member, index) => {
            const isExpanded = expandedMembers[member.id]?.open;
            return (
              <Collapsible
                key={member.id}
                open={isExpanded}
                onOpenChange={() => toggleMemberExpansion(member.id)}
              >
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ delay: index * 0.03 }}
                >
                  <Card
                    className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => toggleMemberExpansion(member.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <Avatar className="h-10 w-10 shrink-0">
                          <AvatarFallback
                            className={`${getAvatarColor(index)} text-white text-sm font-bold`}
                          >
                            {getInitials(member.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-semibold text-zinc-900 truncate">{member.name}</h3>
                            <ChevronDown
                              className={`h-4 w-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </div>
                          <p className="text-sm text-zinc-500 truncate">{member.email}</p>
                          <div className="flex items-center gap-3 mt-1.5">
                            {member.phone && (
                              <span className="text-xs text-zinc-400">{member.phone}</span>
                            )}
                            <span className="inline-flex items-center justify-center h-5 min-w-5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold px-1.5">
                              {activeBorrows[member.id] ?? '—'} active
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-zinc-100">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-zinc-500 hover:text-amber-600 hover:bg-amber-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditDialog(member);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1.5" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-zinc-500 hover:text-rose-600 hover:bg-rose-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(member);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
                <CollapsibleContent>
                  <div className="bg-zinc-50 border border-t-0 border-zinc-200 rounded-b-lg px-3 py-3 -mt-1">
                    <h4 className="text-xs font-semibold text-zinc-600 mb-2 flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5" />
                      Borrowing History
                    </h4>
                    {expandedMembers[member.id]?.loading ? (
                      <div className="space-y-2">
                        {Array.from({ length: 2 }).map((_, i) => (
                          <Skeleton key={i} className="h-10 w-full rounded" />
                        ))}
                      </div>
                    ) : expandedMembers[member.id]?.records?.length === 0 ? (
                      <p className="text-xs text-zinc-400 text-center py-2">No history</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {expandedMembers[member.id]?.records?.map((record) => (
                          <div
                            key={record.id}
                            className="bg-white rounded-md border border-zinc-200 p-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-medium text-zinc-800 truncate flex-1">
                                {record.book.title}
                              </p>
                              {getStatusBadge(record.status)}
                            </div>
                            <p className="text-[11px] text-zinc-400 mt-1">
                              {formatDate(record.borrowDate)} – {formatDate(record.dueDate)}
                              {record.returnDate ? ` · Returned ${formatDate(record.returnDate)}` : ''}
                            </p>
                            {record.fineAmount > 0 && (
                              <p className="text-[11px] text-rose-600 font-medium mt-0.5">
                                ${record.fineAmount.toFixed(2)} fine
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </AnimatePresence>
      </div>
    );
  }

  // ── Main render ──
  return (
    <div className="space-y-4">
      {/* Header Row */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            placeholder="Search by name, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 bg-white"
          />
        </div>
        <Button
          onClick={openAddDialog}
          className="bg-amber-600 hover:bg-amber-700 text-white h-10 shrink-0"
        >
          <UserPlus className="h-4 w-4 mr-2" />
          Add Member
        </Button>
      </motion.div>

      {/* Table / Cards */}
      {renderDesktopTable()}
      {renderMobileCards()}

      {/* Member Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-zinc-900">
              {editingMember ? 'Edit Member' : 'Add New Member'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="member-name">
                Name <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="member-name"
                placeholder="Full name"
                value={formName}
                onChange={(e) => {
                  setFormName(e.target.value);
                  if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: '' }));
                }}
                className={formErrors.name ? 'border-rose-400' : ''}
              />
              {formErrors.name && (
                <p className="text-xs text-rose-500">{formErrors.name}</p>
              )}
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="member-email">
                Email <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="member-email"
                type="email"
                placeholder="email@example.com"
                value={formEmail}
                onChange={(e) => {
                  setFormEmail(e.target.value);
                  if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: '' }));
                }}
                className={formErrors.email ? 'border-rose-400' : ''}
              />
              {formErrors.email && (
                <p className="text-xs text-rose-500">{formErrors.email}</p>
              )}
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label htmlFor="member-phone">Phone</Label>
              <Input
                id="member-phone"
                placeholder="Phone number"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
              />
            </div>

            {/* Address */}
            <div className="space-y-2">
              <Label htmlFor="member-address">Address</Label>
              <Input
                id="member-address"
                placeholder="Address (optional)"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={submitting}
              className="border-zinc-300"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {submitting ? (
                <motion.div
                  className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                />
              ) : editingMember ? (
                'Save Changes'
              ) : (
                'Add Member'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-zinc-900">
              Delete Member
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-semibold text-zinc-700">{deleteTarget?.name}</span>? This
              action cannot be undone. Members with active borrow records cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="border-zinc-300">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-rose-600 hover:bg-rose-700 text-white focus:ring-rose-600"
            >
              {deleting ? (
                <motion.div
                  className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                />
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}