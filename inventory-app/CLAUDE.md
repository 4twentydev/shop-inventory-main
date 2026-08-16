# CLAUDE.md

## Commands

```bash
# Development
pnpm dev              # Start dev server with Turbopack (http://localhost:3000)
pnpm build            # Production build
pnpm start            # Serve production build
pnpm lint             # Run ESLint

# Database (Drizzle)
pnpm db:push          # Push schema directly to DB (development)
pnpm db:generate      # Generate migrations from schema changes
pnpm db:migrate       # Apply migrations
pnpm db:studio        # Open Drizzle Studio GUI
pnpm db:seed          # Seed admin user (usage: pnpm db:seed [pin] [name])
```

## Architecture

### Tech Stack
- **Next.js 16** with App Router and Turbopack
- **Tailwind CSS v4** + shadcn/ui components (manually configured)
- **Drizzle ORM** with Neon Postgres (serverless HTTP driver)
- **pnpm** as package manager
- **motion** (Framer Motion v12+) for animations

### Key Patterns

**Database Connection (`lib/db.ts`)**: Lazy-initialized proxy pattern. Import as `import { db, schema } from "@/lib/db"`.

**Authentication (`lib/auth.ts`)**: PIN-based auth with bcrypt hashing. Sessions stored in DB with 12-hour expiration.

**Proxy (`proxy.ts`)**: Next.js 16 renamed middleware to proxy. Handles route protection. Public paths: `/lock`, `/api/auth/pin`, `/api/cron`.

**Dynamic Schema**: Part attributes stored in JSONB `parts.attributes` column. Column definitions tracked in `column_definitions` table. Excel headers dynamically define what attributes each part carries.

**Excel Import**: Single workbook with sheets: `categories` (category list), `zones` (location list), `parts list` (master parts), plus category-named sheets for initial inventory data.

### Route Structure
- `/lock` - PIN entry (public)
- `/kiosk` - Main search/browse interface
- `/item/[partId]` - Part detail with TAKE/RETURN
- `/admin` - Admin dashboard (users, import, transfer, history, profiles, notifications)

### Environment Variables
Required: `DATABASE_URL`
Optional: `SESSION_SECRET`, `CRON_SECRET`, `NOTIFICATION_TIMEZONE`

### Conventions
- TypeScript with 2-space indentation
- Components: PascalCase; files: kebab-case
- Use path aliases: `@/lib/...`, `@/components/...`
- Commits use conventional prefixes: `feat:`, `fix:`, `style:`, `docs:`
