# F01 Access and users: plan

Project tasks covered: T-02, T-03 and the role, validation and error parts of T-04.

## Approach

| Topic | Choice |
|---|---|
| Auth | Better Auth with Prisma adapter and admin plugin, roles `admin`, `member`, `viewer`; `disableSignUp`; cookie cache off; `revokeSessionsOnPasswordReset`; password minimum 12; reset token 1 hour |
| Invite | Create the user with no password and an empty name, then store a `reset-password:<token>` verification value expiring in 72 hours. Setting the password creates the credential. Resend and deactivate delete the user's `reset-password:` values |
| Endpoints | `/api/auth/[...all]` passes only an allow-list to Better Auth. `set-password` is our own route (`Origin` checked, no session) |
| Sign-in limit | Ours, not Better Auth's (which counts successes too; disable its rule for `/sign-in/email`). Atomically reserve an attempt in `RateLimit`, release it on success. `SIGNIN_MAX_FAILURES` (5), 60-second window |
| Client address | Last `X-Forwarded-For` entry (added by the load balancer), copied into a header we overwrite and Better Auth is told to read |
| User changes | One transaction with an advisory lock: check the actor is still an active admin, change, delete sessions and links |
| Reset email | Sent without awaiting, so timing does not reveal whether the account exists. Skipped unless the user is active |
| Pages | Every page calls `requirePageUser`; a layout check alone does not rerun on client navigation |
| First admin | `npm run db:seed` with `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NAME`; `SEED_ADMIN_PASSWORD` for local and test only, otherwise an invite is emailed |

## Shared interfaces (later features use these)

```ts
// src/server/auth/session.ts
type Role = "admin" | "member" | "viewer";
type CurrentUser = { id: string; name: string; email: string; role: Role };
getCurrentUser(headers: Headers): Promise<CurrentUser | null>;
requireUser(headers: Headers): Promise<CurrentUser>;              // throws 401
requirePageUser(options?: { role?: "member" | "admin"; returnTo?: string }): Promise<CurrentUser>;
// no session: redirect to /sign-in?next=<returnTo>; wrong role: redirect to the landing page

// src/server/auth/roles.ts
hasRole(user: { role: Role }, needed: "member" | "admin"): boolean;   // "member" includes admin
assertRole(user: { role: Role }, needed: "member" | "admin"): void;   // throws 403
landingPath(role: Role): "/incidents" | "/status";

// src/server/auth/users.ts
const activeUserWhere: Prisma.UserWhereInput;      // not banned, has a password
const activeMemberWhere: Prisma.UserWhereInput;    // activeUserWhere and role admin or member
listActiveMembers(db?: Prisma.TransactionClient): Promise<{ id: string; name: string }[]>;

// src/server/http/errors.ts
class AppError extends Error { status: number; code: string; fields?: Record<string, string>; current?: unknown }
unauthorized(); forbidden(message?); notFound(); invalid(fields); rateLimited();
conflict(current: { value: unknown; version: number }); incidentResolved();

// src/server/http/route.ts : Origin check on writes, session, role, error shape, request ID
apiRoute<P = {}>(
  options: { role?: "member" | "admin" },
  handler: (ctx: { request: Request; user: CurrentUser; params: P; requestId: string }) => Promise<Response>,
): (request: Request, context: { params: Promise<P> }) => Promise<Response>;

// src/server/http/{origin,validate}.ts
assertSameOrigin(request: Request): void;
parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>>;  // throws 422

// src/server/mail/mailer.ts : the only place a transport is chosen (F06 wraps it)
interface Mailer { send(message: { to: string; subject: string; text: string }): Promise<void> }
getMailer(): Mailer;                                 // MAIL_TRANSPORT = smtp | ses

// src/server/log.ts : structured JSON; never pass tokens, passwords or incident text
log(level: "info" | "warn" | "error", message: string, fields?: object): void;

// src/components/api-client.ts
type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string;
      fields?: Record<string, string>; current?: { value: unknown; version: number } };
apiFetch<T>(url: string, init?: RequestInit): Promise<ApiResult<T>>;   // network failure: status 0, code "network"
```

Components: `app-shell/` (`nav-items.ts` lists top-bar links), `ui/` (shadcn), `confirm-dialog.tsx`, `data-list.tsx` (table, cards below 640px), `announcer.tsx` (`useAnnounce()` for polite "Saved" messages).

Test helpers: `tests/helpers/db.ts` (`resetDb()`, refuses a database not ending `_test`), `tests/helpers/users.ts` (`createTestUser({ role, state })` returning the user and session cookie), `tests/helpers/mail.ts`, `e2e/helpers/{users,mail}.ts`.

## Files

| Path | Content |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `prisma.config.ts` | Auth tables, seed |
| `src/server/auth/` | `auth.ts` (lazy `getAuth()`, so build needs no env), `session.ts`, `roles.ts`, `users.ts`, `links.ts`, `rate-limit.ts` |
| `src/server/users/service.ts` | `listUsers`, `inviteUser`, `resendInvite`, `changeRole`, `deactivateUser` |
| `src/server/http/`, `src/server/mail/`, `src/server/env.ts`, `src/server/log.ts` | Conventions above, `smtp.ts`, `ses.ts`, `templates.ts` |
| `src/app/api/auth/[...all]/`, `src/app/api/auth/set-password/`, `src/app/api/users/`, `src/app/api/users/[id]/` | Routes |
| `src/app/(auth)/{sign-in,forgot-password,set-password}/` | S01, S02 |
| `src/app/(app)/layout.tsx`, `{incidents,status,users,account}/` | Shell and pages |
| `src/app/page.tsx`, `tests/home.test.ts` | Root redirects; replace the old test |
| `next.config.ts` | Security headers; `Referrer-Policy: no-referrer` on `/set-password` |
| `.env.example`, `README.md`, `compose.yaml` | `BETTER_AUTH_SECRET`, `APP_URL`, `MAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `SIGNIN_MAX_FAILURES`, `SEED_ADMIN_*`, `TEST_DATABASE_URL` |
| `vitest.config.ts`, `tests/setup/`, `playwright.config.ts`, `e2e/` | Test database (migrated once, files run one at a time), Playwright against a production build |

## Dependencies

Add and pin: `better-auth`, `zod`, `nodemailer`, `@aws-sdk/client-sesv2`, shadcn/ui's packages, `@playwright/test`. Theme tokens already exist in `src/app/globals.css`; keep them when initialising shadcn.

## Order

Schema and test database, then the auth proof (T-03), then session and HTTP conventions, mailer, user management, screens, E2E.

## Risks

| Risk | Response |
|---|---|
| Invite design relies on Better Auth's verification format | Prove it first (F01-T02). Fallback: our own hashed invite token and password creation |
| Better Auth may reject an enum `role` column or a password-less, empty-name user | Proved in F01-T02; fall back to a string column with a check, or the email as the temporary name |
| Link tokens are stored unhashed in `Verification` | Short expiry, single use; hash identifiers if T-03 shows revocation still works |
| Secure cookies would break WebKit tests on `http://localhost` | Secure flag follows the `APP_URL` scheme |
| Production seed needs to send email | Its task role needs SES send (T-08) |
