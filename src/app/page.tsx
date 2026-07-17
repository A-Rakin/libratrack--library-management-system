"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  ArrowRightLeft,
  Library,
  Menu,
  X,
  Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Dashboard from "@/components/library/dashboard";
import BooksTab from "@/components/library/books-tab";
import MembersTab from "@/components/library/members-tab";
import BorrowTab from "@/components/library/borrow-tab";

const tabs = [
  { value: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { value: "books", label: "Books", icon: BookOpen },
  { value: "members", label: "Members", icon: Users },
  { value: "borrowing", label: "Borrowing", icon: ArrowRightLeft },
] as const;

type TabValue = (typeof tabs)[number]["value"];

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabValue>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const seedData = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = await res.json();
      if (data.seeded) {
        toast.success(`Seeded ${data.booksCount} books and ${data.membersCount} members`);
        // Refresh current tab
        setActiveTab((prev) => prev);
      } else {
        toast.info("Database already has data");
      }
    } catch {
      toast.error("Failed to seed database");
    } finally {
      setSeeding(false);
    }
  };

  // Auto-seed on first load
  useEffect(() => {
    const checkAndSeed = async () => {
      try {
        const res = await fetch("/api/stats");
        const data = await res.json();
        if (data.totalBooks === 0) {
          await fetch("/api/seed", { method: "POST" });
        }
      } catch {
        // Will try again
      }
    };
    checkAndSeed();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-stone-50/50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo / Brand */}
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-amber-100 text-amber-700">
                <Library className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  LibraTrack
                </h1>
                <p className="text-[10px] text-muted-foreground -mt-0.5 hidden sm:block">
                  Library Management System
                </p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <Button
                    key={tab.value}
                    variant={activeTab === tab.value ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setActiveTab(tab.value)}
                    className="gap-2"
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </Button>
                );
              })}
            </nav>

            {/* Right side actions */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={seedData}
                disabled={seeding}
                className="hidden sm:flex gap-2"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? "Seeding..." : "Seed Data"}
              </Button>

              {/* Mobile menu button */}
              <Button
                variant="ghost"
                size="sm"
                className="md:hidden"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-border bg-white"
            >
              <div className="px-4 py-3 space-y-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <Button
                      key={tab.value}
                      variant={activeTab === tab.value ? "default" : "ghost"}
                      className="w-full justify-start gap-3"
                      onClick={() => {
                        setActiveTab(tab.value);
                        setMobileMenuOpen(false);
                      }}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </Button>
                  );
                })}
                <Button
                  variant="outline"
                  className="w-full justify-start gap-3 sm:hidden"
                  onClick={seedData}
                  disabled={seeding}
                >
                  <Database className="w-4 h-4" />
                  {seeding ? "Seeding..." : "Seed Data"}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "dashboard" && <Dashboard />}
            {activeTab === "books" && <BooksTab />}
            {activeTab === "members" && <MembersTab />}
            {activeTab === "borrowing" && <BorrowTab />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Sticky Footer */}
      <footer className="mt-auto border-t border-border bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <Library className="w-3.5 h-3.5 text-amber-500" />
              LibraTrack Library Management System
            </p>
            <p>
              Built with Next.js, Prisma & shadcn/ui
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}