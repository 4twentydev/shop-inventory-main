# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
bun dev              # Start dev server with Turbopack (http://localhost:3000)
bun run build        # Production build
bun run start        # Serve production build
bun run lint         # Run ESLint
bun run lint-fix     # Auto-fix ESLint issues
bun run check        # Run Next.js type/lint checks
bun run check-fix    # Auto-fix Next.js check issues
bun run format       # Format code

# Database (Drizzle)
bun run db:push      # Push schema directly to DB (development)
bun run db:generate  # Generate migrations from schema changes
bun run db:migrate   # Apply migrations
bun run db:studio    # Open Drizzle Studio GUI
bun run db:seed              # Seed admin user
bun run db:seed-locations    # Seed sample locations
bun run db:seed-destinations # Seed sample destinations
bun run db:seed-new-parts    # Seed/update parts from NEW_PARTS_LIST.xlsx
bun run db:update-categories # Sync part categories from workbook
bun run db:standardize-part-ids    # Update all ACM/SPL/HPL/Extrusion part IDs to standard format
bun run db:assign-extrusion-images # Auto-assign profile images to extrusion parts from /public
bun run db:backfill-instance-ids   # Backfill instanceId for existing parts that don't have one
# scripts/import-excel.ts exists as a standalone script (no package.json shortcut)
```

Note: No test suite is currently configured. All scripts require `DATABASE_URL` in `.env.local`.

## Architecture

### Tech Stack
- **Next.js 15** with App Router and Turbopack
- **Tailwind CSS v4** + shadcn/ui components
- **Drizzle ORM** with Neon Postgres (serverless HTTP driver)
- **Bun** as package manager and script runner
- **Gemini API** with tool-calling for AI assistant
- **Resend** for transactional email (daily summaries, problem reports)

### Key Patterns

**Database Connection (`lib/db.ts`)**: Uses a lazy-initialized proxy pattern to avoid build-time errors when DATABASE_URL isn't available. Import as `import { db, schema } from "@/lib/db"`. Never import individual tables directly. Drizzle config loads credentials from `.env.local`.

**Authentication (`lib/auth.ts`)**: PIN-based auth with bcrypt hashing. Sessions stored in DB with 12-hour expiration. Key functions:
- `getCurrentUser()` - Get user from session cookie
- `requireAuth()` / `requireAdmin()` - Auth guards for API routes
- `authenticateByPin(pin)` - Login flow

**Middleware (`middleware.ts`)**: Edge middleware handles route protection. Public paths: `/lock`, `/api/auth/pin`. Admin role checks happen at page/API level (not in middleware) since edge middleware can't do async DB calls.

**Instance ID System (`lib/instance-id.ts`)**: Auto-generated human-readable identifiers that distinguish unique part variants. Combines attributes (partName, jobNumber, dimensions, thickness, brand, color) into strings like `ACM_PLUS_24013_50x100_AlucobondPlus_Red`. Used in receiving and import workflows to prevent duplicates while keeping the base partId simple.

**Parts Catalog (`lib/parts-catalog.ts`)**: Defines the canonical parts list and category system:
- `CATEGORIES` array defines 13 category types (DRY_EXT, PER_EXT, ACM, SPL, HPL, RIVET, MISC, etc.) each with configurable UI behavior (autoGenerateId, colorOptions, showJobNumber, showDimensions, etc.)
- `CATALOG_PARTS` is the source of truth for known parts (from NEW_PARTS_LIST.xlsx)
- Helpers: `getCatalogPart()`, `getCategoryDef()`, `isExtrusionCategory()`

**Email Templates (`lib/email-templates.ts`)**: HTML email generators for daily summaries and no-activity reports. Uses `escapeHtml()` for user input sanitization.

**Schema (`drizzle/schema.ts`)**: Core tables:
- `users` - PIN auth, roles via `userRoleEnum` (admin/user)
- `sessions` - Token-based sessions
- `parts` - Catalog with partId, name, color, category, plus extended fields (jobNumber, sizeW/sizeL, thickness, brand, pallet, unit, instanceId)
- `locations` - Storage locations with type/zone
- `inventory` - Quantities per part+location (unique constraint on partId+locationId)
- `inventoryMoves` - Audit trail of all movements
- `settings` - App configuration key/value store
- `adminNotifications` / `adminNotificationReads` - Daily summaries and problem reports (unique on notificationId+userId)
- `quarterlyCounts` / `quarterlyCountRecords` - Count cycle management with variance tracking (unique on countId+partId+locationId)

**Page/Client Component Pattern**: Pages are server components that delegate to `*-client.tsx` for interactivity (e.g., `app/kiosk/page.tsx` renders `<KioskClient />`). Client components handle state, effects, and user interactions.

**Inventory Move Logic (`/api/move`)**: Handles both TAKE (negative deltaQty) and RETURN (positive deltaQty). Creates inventory records on first return to a new location. Validates part/location existence and prevents negative inventory.

**Transfer Logic (`/api/admin/transfer`)**: Creates two move records per transfer (negative from source, positive to destination). Validates source has sufficient quantity.

### Route Structure
- `/lock` - PIN entry (public)
- `/kiosk` - Main search interface
- `/item/[partId]` - Part detail with TAKE/RETURN
- `/admin` - User management, Excel import, quarterly counts
- `/api/ai/chat` - AI assistant with Gemini tool-calling (searchParts, filterParts, getPartDetails, getRecentMoves, getLastMoveForPart, listLocations, listCategories, listBrands, getInventoryByLocation, getLowStockParts, getInventorySummaryByJob, getInventorySummaryByBrand)
- `/api/autocomplete` - Part name autocomplete for search
- `/api/admin/receiving` - Batch receiving with auto part creation and instanceId generation
- `/api/admin/transfer` - Transfer between locations
- `/api/admin/quarterly-count` - Count cycle management (create, record, verify, export, complete)
- `/api/admin/parts` - CRUD for parts catalog (admin)
- `/api/admin/locations` - Location management (admin)
- `/api/admin/inventory` - Inventory overrides (admin)
- `/api/admin/moves` - Movement history query (admin)
- `/api/admin/export` - Data export (admin)
- `/api/admin/notifications` - Admin notification inbox (daily summaries, problem reports)
- `/api/admin/profiles` - Profile image management
- `/api/report-problem` - User-submitted problem reports (sent via email)
- `/api/cron/daily-summary` - Scheduled email (protected by `CRON_SECRET`)

### Environment Variables
Required: `DATABASE_URL`, `SESSION_SECRET`
Optional: `GEMINI_API_KEY`, `GEMINI_MODEL` (defaults to gemini-1.5-flash), `RESEND_API_KEY` (email notifications), `CRON_SECRET` (protects `/api/cron/*`), `NOTIFICATION_TIMEZONE` (defaults to America/New_York), `NOTIFICATION_EXTRA_EMAILS` (comma-separated recipient list for daily summaries and problem reports)

### Next.js Configuration
- Experimental `serverActions` with 10MB body size limit (for Excel uploads)
- Turbopack enabled in dev

### Excel Import Format
The admin import expects workbooks with these sheets:
- **Parts**: `Part_ID`, `Part_Name`, `Color`, `Category`
- **Locations**: `Location_ID`, `Type`, `Zone`
- **Inventory sheets** (any of: `Extrusion_Inventory`, `ACM_Inventory`, `SPL_inventory`, `HPL_Inventory`, `Rivet_Inventory`, `Misc_Inventory`): `Part_ID`, `Part_Name`, `Color`, `Location_ID`, `Quantity`

Import uses `LEGACY_CATEGORY_MAP` for backward compatibility with old spreadsheet category names and generates instanceIds to ensure uniqueness.

### Styling
UI follows `STYLE_GUIDE.md` - a warm sand/beige theme with Tailwind CSS v4 custom properties and shadcn/ui components. Key colors: `--accent-primary` (warm orange for CTAs), `--accent-secondary` (blue). Supports light/dark themes via `data-theme` attribute.

### Conventions
- TypeScript with 2-space indentation
- Commits use conventional prefixes: `feat:`, `fix:`, `style:`, `docs:`
- Components: PascalCase; files: kebab-case
- Use path aliases: `@/lib/...`, `@/components/...`
- API error pattern: check `res.ok` on all fetch calls; admin routes return `{ error: "message" }` with appropriate status codes
