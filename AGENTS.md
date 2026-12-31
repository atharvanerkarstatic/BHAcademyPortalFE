# Repository guide

## Commands

- Use `npm ci` to install from `package-lock.json` (`bun.lock` is also tracked; keep lockfiles in sync when dependencies change).
- Run `npm run dev` for development; run `npm run build` before `npm start` for production.
- Run `npm run lint`; scope it with `npm run lint -- 'app/(portal)/categories/page.tsx'`.
- Run `npx next typegen` before `npx tsc --noEmit` so generated route types exist.
- There is no test runner or test script configured.

## App and API boundaries

- Routes live in root `app/`, while `@/*` resolves to `src/*`, not the repository root.
- `app/layout.tsx` loads `Plus_Jakarta_Sans` (`--font-jakarta`) and mounts `ToastProvider` (`src/components/ui/toast.tsx`).
- `app/(portal)/layout.tsx` (`dynamic = "force-dynamic"`) gates the authenticated shell (`PortalShell`), redirects unauthenticated users to `/login` and users without accessible routes to `/access-denied`, and initializes `AuthProvider`.
- `next.config.ts` disables `cacheComponents` and `partialPrefetching`, sets `experimental.serverActions.bodySizeLimit` to `10mb` for file/CSV uploads, and configures `@tailwindcss/turbopack` for `*.css`.
- Keep feature API calls in `src/features/<feature>/action.ts` (`"use server"`) with payload/response types in the adjacent `types.ts` (`auth`, `profile`, and `reports` keep types inline in `action.ts`).
  Return `{ success, data, message, error }` objects from actions instead of throwing `ApiError` to client components, and call `revalidatePath` after mutations.
- Use server-side `apiFetch` from `src/lib/api.ts` for authenticated JSON and `FormData` backend requests.
  It adds bearer tokens, omits `Content-Type` for `FormData`, disables caching (`cache: "no-store"`), retries once after token refresh on `401`, `307`, or `403`, clears auth cookies on refresh failure, and throws `ApiError`.
  Pass paths relative to the API base, such as `/v1/category`; the base already includes `/api`.
- `apiFetch` parses JSON responses (except `204`); non-JSON CSV/text downloads (report exports, bulk exports, sample import files) call `fetch` directly with `ACCESS_COOKIE` and `config.apiBaseUrl`.
- UI pagination is 1-based; list actions convert it to Spring's 0-based `page` (`Math.max(page - 1, 0)`).
- `src/config/env.ts` selects the backend with `APP_ENV` (`dev` by default):
  - `dev` connects to `http://localhost:8080/api`.
  - `uat` connects to the hosted dev/UAT backend (`https://bhps-dev-e5405195a6cd.herokuapp.com/api`).
  - `prod` contains an invalid placeholder URL (`https:///api`); configure it before use.
- `app/(portal)/users/page.tsx` redirects to `/accounts`; admin user management lives at `/admin-users`.

## Authorization

- Root `proxy.ts` (`export async function proxy`) handles session refresh and route authorization; do not add a parallel `middleware.ts`.
  `/api/auth/*` bypasses proxy checks (for example `app/api/auth/logout/route.ts`).
- When adding protected routes, update `ROUTE_PERMISSIONS` and `CANDIDATE_LANDING_ROUTES` in `src/lib/route-permissions.ts`, plus `src/components/layout/nav-items.ts`.
  `ROUTE_PERMISSIONS` rules are first-match: put specific create/edit rules before broad list rules.
  Personal utility pages (`/access-denied`, `/profile`, `/change-password`) are always allowed for authenticated users; other unmatched routes are allowed for users with any accessible app route.
- `AuthProvider` (`src/lib/auth-context.tsx`) and `Sidebar` (`src/components/layout/sidebar.tsx`) enforce a `systemRole` / `isSystemRole` check from `/v1/users/profile`: nav items with `requiresSystemRole: true` (`/trainers`, `/admin-users`, `/roles`) are hidden for non-system roles, and `AuthProvider` redirects non-system roles away from `/trainers/*`, `/admin-users/*`, and `/users/*`.
- Check permissions inside server actions (`getCurrentUser` + `hasPermission`) as well as in navigation and client UI (`useAuth().can` or `<Can>`).
  Use `hasPermission` with combined `[...user.roles, ...user.permissions]`; arrays mean OR, and `system.all` / `ROLE_ADMINISTRATOR` bypass individual checks.
  After updating roles or role permissions, call `refreshUserSessionAction` (`src/features/auth/action.ts`) so cookies and client permissions stay in sync.
- Reuse `refreshTokens` in `src/lib/auth-api.ts` and cookie builders in `src/lib/auth-cookies.ts`.
  Refresh requests are deduplicated in-flight because refresh tokens are single-use.
  `access_token`, `refresh_token`, and `user_email` are HTTP-only; `user_perms` and `auth_updated` are client-readable (`httpOnly: false`) for synchronous UI checks and access-update toasts.

## Shared UI and utilities

- Tailwind v4 theme tokens and imports (`tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`) live in `app/globals.css`; there is no Tailwind config file.
- Follow `components.json` for shadcn generation: `radix-nova`, the unified `radix-ui` package, Lucide icons, and `src/components/ui`.
- `src/lib/utils.ts` re-exports `cn` from the `cn` package.
- Reuse shared modules before creating new helpers:
  - Tables, headers, status badges, and translations: `src/components/common/` (`DataTable`, `PageHeader`, `StatusText`, `MultilingualContentTable`).
  - Report filter and export layout: `src/features/reports/components/report-page-layout.tsx`.
  - Toasts: `useToast` from `src/components/ui/toast.tsx`.
  - Input validation/sanitization and image checks (PNG/JPG/JPEG, max 5 MB): `src/lib/validations.ts`.
  - CSV parsing: `src/lib/csv-parser.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
