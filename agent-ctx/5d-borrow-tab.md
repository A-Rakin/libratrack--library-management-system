# Task 5d: Borrow & Return Tab Component

## Status: Completed

## Summary
Created `/home/z/my-project/src/components/library/borrow-tab.tsx` — a fully self-contained `'use client'` React component for the Library Management System's Borrow & Return tab.

## What was built
- **Borrow Section** (left card): Searchable book/member selectors using Popover+Command, duration select (7/14/21/30 days), borrow button with loading state, form reset on success, toast notifications.
- **Return Section** (right card): Fetches all borrow records, filters to active (borrowed/overdue), displays each with book info, member name, dates, status badges (emerald Active, pulsing rose Overdue), fine calculation display, return button.
- **Overdue Return Dialog**: AlertDialog showing fine breakdown when returning overdue books.
- **Summary Section**: 3-column grid showing total active borrows, total overdue, and outstanding fines with colored backgrounds.
- **Animations**: framer-motion AnimatePresence for list entry/exit, layout animations.
- **Responsive**: 2-column on lg+, stacked on mobile. Scrollable records list with max-height.
- **Error/Empty/Loading states**: Skeletons during loading, centered empty state, toast errors on API failures.

## API Endpoints Used
- `GET /api/books?limit=100` — available book listing
- `GET /api/members?limit=100` — member listing
- `GET /api/borrow` — all borrow records (with server-side overdue detection)
- `POST /api/borrow { bookId, memberId, borrowDays }` — create borrow
- `POST /api/return { recordId }` — return book

## Notes
- Fine rate: $2/day overdue (client-side display matches server-side calculation)
- No indigo/blue colors used — emerald for active, rose/red for overdue, amber for warnings
- ESLint passes with zero errors
- Dev server compiles cleanly