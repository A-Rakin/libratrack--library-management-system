"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Users, ArrowRightLeft, AlertTriangle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

// ── Types ──────────────────────────────────────────────────────────────────

interface GenreStat {
  genre: string;
  count: number;
}

interface RecentBorrow {
  book: { title: string; author: string };
  member: { name: string };
  borrowDate: string;
}

interface LibraryStats {
  totalBooks: number;
  totalMembers: number;
  activeBorrows: number;
  overdueCount: number;
  totalFinesCollected: number;
  totalOutstandingFines: number;
  genreStats: GenreStat[];
  recentBorrows: RecentBorrow[];
  monthlyData: { month: string; count: number }[];
}

// ── Constants ──────────────────────────────────────────────────────────────

const WARM_BAR_COLORS = [
  "bg-amber-400/70 dark:bg-amber-500/50",
  "bg-orange-400/70 dark:bg-orange-500/50",
  "bg-rose-400/70 dark:bg-rose-500/50",
  "bg-emerald-400/70 dark:bg-emerald-500/50",
  "bg-yellow-400/70 dark:bg-yellow-500/50",
  "bg-teal-400/70 dark:bg-teal-500/50",
];

const STATS_CARDS = [
  {
    key: "totalBooks" as const,
    label: "Total Books",
    icon: BookOpen,
    iconBg: "bg-amber-100 dark:bg-amber-900/50",
    iconColor: "text-amber-600 dark:text-amber-400",
    cardBg: "bg-amber-50 dark:bg-amber-950/30",
  },
  {
    key: "totalMembers" as const,
    label: "Total Members",
    icon: Users,
    iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    cardBg: "bg-emerald-50 dark:bg-emerald-950/30",
  },
  {
    key: "activeBorrows" as const,
    label: "Active Borrows",
    icon: ArrowRightLeft,
    iconBg: "bg-sky-100 dark:bg-sky-900/50",
    iconColor: "text-sky-600 dark:text-sky-400",
    cardBg: "bg-sky-50 dark:bg-sky-950/30",
  },
  {
    key: "overdueCount" as const,
    label: "Overdue Books",
    icon: AlertTriangle,
    iconBg: "bg-rose-100 dark:bg-rose-900/50",
    iconColor: "text-rose-600 dark:text-rose-400",
    cardBg: "bg-rose-50 dark:bg-rose-950/30",
  },
] as const;

// ── Animation variants ─────────────────────────────────────────────────────

const cardVariants = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: (i: number) => ({
    opacity: 1,
    scale: 1,
    transition: { delay: i * 0.08, duration: 0.35, ease: "easeOut" },
  }),
};

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.35 + i * 0.1, duration: 0.4, ease: "easeOut" },
  }),
};

// ── Sub-components ─────────────────────────────────────────────────────────

function StatCardSkeleton() {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-xl" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-12" />
        </div>
      </div>
    </Card>
  );
}

function StatsCards({ stats }: { stats: LibraryStats }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STATS_CARDS.map((card, i) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={card.key}
            custom={i}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
          >
            <Card className={`${card.cardBg} p-4`}>
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className={`h-6 w-6 ${card.iconColor}`} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm text-muted-foreground">
                    {card.label}
                  </span>
                  <span className="text-2xl font-bold tracking-tight">
                    {stats[card.key]}
                  </span>
                </div>
              </div>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}

function GenreChart({ genreStats }: { genreStats: GenreStat[] }) {
  const maxCount = Math.max(...genreStats.map((g) => g.count), 1);

  return (
    <Card className="p-6">
      <CardHeader className="p-0 pb-4">
        <CardTitle className="text-base font-semibold">
          Genre Distribution
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex flex-col gap-3">
          {genreStats.map((genre, i) => (
            <div key={genre.genre} className="flex items-center gap-3">
              <span className="w-24 shrink-0 truncate text-sm text-muted-foreground">
                {genre.genre}
              </span>
              <div className="relative h-7 flex-1 overflow-hidden rounded-md bg-muted/50">
                <motion.div
                  className={`absolute inset-y-0 left-0 rounded-md ${WARM_BAR_COLORS[i % WARM_BAR_COLORS.length]}`}
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(genre.count / maxCount) * 100}%`,
                  }}
                  transition={{ delay: 0.5 + i * 0.08, duration: 0.5, ease: "easeOut" }}
                />
              </div>
              <span className="w-8 shrink-0 text-right text-sm font-medium tabular-nums">
                {genre.count}
              </span>
            </div>
          ))}
        </div>
        {genreStats.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No genre data available.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function RecentActivity({ recentBorrows }: { recentBorrows: RecentBorrow[] }) {
  return (
    <Card className="p-6">
      <CardHeader className="p-0 pb-4">
        <CardTitle className="text-base font-semibold">
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex flex-col divide-y divide-border">
          {recentBorrows.map((borrow, i) => (
            <div key={i} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              <p className="text-sm font-medium leading-tight truncate">
                {borrow.book.title}
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground truncate">
                  {borrow.member.name}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(borrow.borrowDate), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
          ))}
        </div>
        {recentBorrows.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No recent activity.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────

export default function Dashboard() {
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch("/api/stats");
        if (!res.ok) throw new Error("Failed to fetch stats");
        const data: LibraryStats = await res.json();
        setStats(data);
      } catch {
        toast.error("Could not load library statistics.");
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {/* Stats cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : stats ? (
        <StatsCards stats={stats} />
      ) : null}

      {/* Two-column layout */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <Skeleton className="mb-4 h-5 w-36" />
            <div className="flex flex-col gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-7 flex-1 rounded-md" />
                  <Skeleton className="h-3 w-6" />
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-6">
            <Skeleton className="mb-4 h-5 w-32" />
            <div className="flex flex-col gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-1 py-3">
                  <Skeleton className="h-4 w-48" />
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <motion.div custom={0} variants={fadeUp} initial="hidden" animate="visible">
            <GenreChart genreStats={stats.genreStats} />
          </motion.div>
          <motion.div custom={1} variants={fadeUp} initial="hidden" animate="visible">
            <RecentActivity recentBorrows={stats.recentBorrows} />
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}