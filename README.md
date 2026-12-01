# Office Attendance

Attendance, daily work remarks, leave and reports for a small or medium office. Employees and
administrators each get their own portal. All dates and times are Indian Standard Time.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Prisma 5 and
Turso / SQLite.

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env        # set ADMIN_INITIAL_PASSWORD (8+ characters)
npm run db:push             # create prisma/dev.db
npm run seed:admin:local    # create ADMIN001
npm run seed:test           # optional: EMP001 and EMP002, password Employee@123
npm run dev:local
```

- Employees: <http://localhost:3000/login>
- Administrators: <http://localhost:3000/admin/login>

> `npm run dev` uses the Turso database whenever `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are
> set in `.env`. Use `npm run dev:local` to be certain you are working on the local file.

## What it does

**Employees** check in and out, write a daily remark before a deadline, request leave, record a daily
travel expense and extra hours worked outside the shift, and see their own calendar, hours and lateness.

**Administrators** see who is in, late, on leave or missing; correct attendance (a reason is
required); approve, reject or revoke leave; see travel expenses; manage accounts and holidays; export CSV and Excel; and
read the audit log.

### Attendance rules

All rules live in [`src/lib/policy.ts`](src/lib/policy.ts) and are configured on the Settings page.

| Situation | Result |
|---|---|
| Shift of at least the full-day hours (default 7) | Present |
| Shift of at least the half-day hours (default 4) | Half day |
| Anything shorter | Needs review, for an admin to decide |
| Check-in later than opening time plus grace period (default 15 min) | Late |
| Past working day with no record | Absent |
| Weekly off day or public holiday with no record | Weekly off / Holiday |
| Day before the account was created | Not counted |
| No check-out after 16 hours | Missing check-out, for an admin to correct |

- "Set status from hours worked" can be switched off, so that every completed shift is Present.
- A shift that crosses midnight belongs to the day it started and can be checked out the next day.
- Absences, weekly offs and holidays are worked out when shown, not stored. Changing a holiday or a
  setting therefore also changes how past days are reported.
- Approving leave marks working days only and never overwrites a day that was worked. Revoking it
  restores the days.

In the monthly totals report, **Working Days** are the month's days without weekly offs, public holidays
and days before joining. Leave days stay in, as do days still to come. **Days Worked** counts a half day
as 0.5, and can exceed Working Days when someone works on an off day.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` / `npm run dev:local` | Development server (Turso if configured / always the local file) |
| `npm run build`, `npm start` | Production build and server |
| `npm test` | Unit tests, build, then API tests |
| `npm run test:unit` | Rules, dates, exports and redaction |
| `npm run test:api` | API tests; needs a build |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm run db:push`, `db:migrate`, `db:studio` | Prisma on the local file |
| `npm run db:push:turso`, `db:verify` | Apply the schema to Turso, and check the connection |
| `npm run seed:admin` | Create the first admin in the configured database |
| `npm run db:redact-audit` | Find passwords that older versions left in the audit log |

API tests run the built app against a temporary database file that is deleted afterwards. They cannot
reach your development or Turso database.

## Deploy to Vercel with Turso

1. Create a database: `turso db create office-attendance`, then `turso db show office-attendance --url`
   and `turso db tokens create office-attendance`.
2. Put the URL and token in `.env`, then run `npm run db:push:turso` and `npm run seed:admin`.
3. Import the repository in Vercel and set `DATABASE_URL` (`file:./prisma/dev.db`, which Prisma
   requires but does not use), `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `NEXT_PUBLIC_APP_NAME`.

Back up with `turso db shell office-attendance .dump > backup.sql`.

## Security

- Passwords are hashed with bcrypt (cost 12). Accounts made or reset by an admin get a temporary
  password, and the API refuses everything else until it is replaced.
- Session tokens are random, stored only as SHA-256 hashes, and kept in HttpOnly cookies. The two
  portals use separate cookies. Changing a password, resetting one, changing a role or deactivating an
  account signs out the affected sessions.
- Every page and API route checks the session on the server. Writes from another origin are refused.
- Sign-in is rate limited per address and per account. Counters are kept in memory, so on serverless
  hosting they apply per instance; add a shared store if you need a strict limit.
- CSV cells are escaped so that employee-written text cannot run as a spreadsheet formula.
- Audit entries never contain credentials and cannot be deleted from the app.

## Layout

```
src/app/(employee)      employee pages
src/app/admin/(portal)  admin pages
src/app/api             route handlers
src/components/ui       design-system components (colours are tokens in globals.css)
src/lib/policy.ts       attendance rules (pure)
src/lib/time.ts         IST dates and times (pure)
src/lib/http.ts         route handler wrapper, validation, errors
src/lib/auth.ts         sessions and access control
src/proxy.ts            fast redirects and the origin check
tests/                  unit and API tests
```

## License

MIT
