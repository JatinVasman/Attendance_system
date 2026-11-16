# Office Attendance & Work Management System

A production-ready, lightweight, modern web application for office attendance and work-hours management designed for small to medium organizations.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, and **Turso / libSQL**.

---

## 🌟 Key Highlights & Business Requirements

- **No Google / Gmail Dependency**: Custom secure Employee ID & Password authentication. No OAuth or external email accounts required.
- **Strict Role-Based Access Control**: Fully isolated **ADMIN** and **EMPLOYEE** portals with server-side authorization on every route and API endpoint.
- **Centralized Database**: Uses Prisma with hosted Turso SQLite / libSQL. Serverless-ready; no reliance on ephemeral local disks in production.
- **Asia/Kolkata (IST) Timezone**: All calendar dates, check-ins, check-outs, and deadlines operate in Indian Standard Time (`Asia/Kolkata`, UTC+5:30) while storing accurate UTC timestamps in the database.
- **Genuine Reports & Exports**: Generates both standard CSV and genuine **binary Microsoft Excel (.xlsx)** workbooks with proper MIME types.
- **Audit Trails**: Every sensitive administrative correction (attendance modifications, employee status updates, leave decisions) logs old values, new values, timestamp, and mandatory reasons.

---

## 🏗️ Architecture & Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript | Linear/Vercel-inspired SaaS aesthetic, responsive design, Lucide icons |
| **Styling** | Tailwind CSS | Clean white cards, soft shadows, semantic status badges, responsive drawer navigation |
| **Backend** | Next.js Route Handlers | Server-side validation with Zod, secure HTTP-only cookies, SameSite protection |
| **Database** | Turso (libSQL) / SQLite + Prisma ORM | Normalized schema with foreign keys, indexes, and unique constraints |
| **Authentication** | Custom Sessions | Argon2 / bcrypt password hashing, database-backed sessions with SHA-256 token hashing |
| **Reporting** | SheetJS (xlsx) | Real XLSX binary generation and standard CSV exports |
| **Timezone** | date-fns & date-fns-tz | Accurate IST conversion and elapsed-time calculations |

---

## 👥 User Roles & Portals

### 1. Employee Portal (`/login` & `/dashboard`)
- **Credentials**: Employee ID (e.g. `EMP001`) and Password.
- **Today's Status**: Live indicator (`NOT CHECKED IN`, `CURRENTLY WORKING`, `CHECKED OUT`).
- **Clock In / Clock Out**:
  - Exactly one check-in and one check-out per IST calendar day.
  - Real-time client-side elapsed duration ticking counter.
  - Server timestamps are the absolute source of truth.
- **Daily Work Remark**: Submit daily work summary before the configurable deadline (default 9:00 PM IST) with real-time character count.
- **Attendance Calendar**: Monthly interactive calendar with color-coded status badges and detailed date inspection.
- **Leave Applications**: Apply for leave (Casual, Sick, Unpaid, Half-Day, Other), view pending status, review admin comments, or cancel pending requests.
- **My Reports**: Monthly work hour summaries, 8-hour target indicator, and variance tracking.
- **Profile & Security**: Profile details, mandatory password change banner, and self-service password update.

### 2. Admin Portal (`/admin/login` & `/admin/dashboard`)
- **Credentials**: Admin ID (`ADMIN001`) and Password.
- **Overview Dashboard**: Total headcount, present today, currently active, on leave, and pending leave counts.
- **Employee Management**:
  - Create employees with auto-generated sequential codes (`EMP001`, `EMP002`, `EMP003`...).
  - Auto-generate secure temporary passwords with one-click copy.
  - Activate, deactivate, edit names, or reset credentials.
- **Attendance Management**:
  - Filter by date, employee, and status (`PRESENT`, `ABSENT`, `HALF_DAY`, `LEAVE`, `HOLIDAY`, `WEEKLY_OFF`).
  - Add manual attendance or correct missed check-ins/check-outs with a **mandatory reason**.
- **Leave Approvals**: Approve or reject leave requests with administrative feedback; approving auto-marks relevant attendance calendar dates as `LEAVE`.
- **Work Remarks Viewer**: Search and audit daily summaries submitted by employees.
- **Reports & Exports**: Filter by daily, monthly, or employee range and export to **CSV** or genuine **XLSX**.
- **Holiday Calendar**: Configure official company public holidays.
- **Audit Trails**: Full read-only activity trail showing actor, action, target, reason, and before/after values.
- **Office Settings**: Configure office hours, shift start/end, late threshold, weekly off day, and remark cutoff deadline.

---

## 🗄️ Database Schema Overview

```
User (id, employeeCode [UNIQUE], name, passwordHash, role, isActive, mustChangePassword)
  ├── Attendance (id, userId, attendanceDate, checkIn, checkOut, status, remark, remarkUpdatedAt)
  │     [UNIQUE: userId + attendanceDate]
  ├── Session (id, userId, tokenHash [UNIQUE], expiresAt)
  ├── LeaveRequest (id, userId, startDate, endDate, leaveType, reason, status, reviewedById, reviewedAt, adminComment)
  └── AuditLog (id, actorId, action, targetId, oldValue, newValue, reason)

Holiday (id, date [UNIQUE], name, type)
Setting (id, key [UNIQUE], value)
```

---

## 🚀 Getting Started Locally

### 1. Prerequisites
- Node.js 18+ or 20+
- npm or pnpm

### 2. Installation
```bash
git clone <repo-url>
cd Attendence_system
npm install
```

### 3. Environment Variables
Create `.env` based on `.env.example`:
```env
DATABASE_URL="file:./prisma/dev.db"
TURSO_DATABASE_URL="libsql://your-db-name.turso.io"
TURSO_AUTH_TOKEN="your-turso-auth-token"
SESSION_SECRET="change-this-to-a-random-32-char-string-in-production"
ADMIN_INITIAL_PASSWORD="Admin@123456"
NEXT_PUBLIC_APP_NAME="Office Attendance System"
NODE_ENV="development"
```

### 4. Database Setup & Seeding
```bash
# Push schema and create SQLite dev database
npm run db:push

# Seed initial Administrator account (ADMIN001 / Admin@123456)
npm run seed:admin

# Seed sample test employees (EMP001 & EMP002 / Employee@123)
npm run seed:test
```

### 5. Run Automated Test Suite
Run the 36 automated tests covering all 9 requirement domains:
```bash
npx tsx scripts/test-system.ts
```

### 6. Start Development Server
```bash
npm run dev
```
- Employee Login: [http://localhost:3000/login](http://localhost:3000/login)
- Admin Login: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)

---

## 🛡️ Default Test Accounts

| Role | Portal URL | ID / Username | Password |
|---|---|---|---|
| **Administrator** | `/admin/login` | `ADMIN001` | `Admin@123456` |
| **Employee 1** | `/login` | `EMP001` | `Employee@123` |
| **Employee 2** | `/login` | `EMP002` | `Employee@123` |

*(Change passwords immediately in production or upon first login).*

---

## ☁️ Turso Hosted Database Setup

Vercel's serverless environment uses an ephemeral read-only filesystem, so SQLite files stored on disk will not persist across requests. **Turso** provides hosted libSQL (SQLite-compatible) distributed at the edge.

### Step 1: Create Turso Database
1. Install Turso CLI:
   ```bash
   curl -sSfL https://get.tur.so/install.sh | bash
   ```
2. Log in and create database:
   ```bash
   turso auth signup # or turso auth login
   turso db create office-attendance-db
   ```
3. Get the database URL:
   ```bash
   turso db show office-attendance-db --url
   # Output: libsql://office-attendance-db-[username].turso.io
   ```
4. Create an authentication token:
   ```bash
   turso db tokens create office-attendance-db
   # Output: eyJhbGciOi... (keep this private)
   ```

### Step 2: Apply Schema to Turso Cloud
Run the dedicated schema synchronization script:
```bash
npm run db:push:turso
```
This applies the complete SQL DDL schema (all 7 tables, relations, and 13 indexes) directly to your Turso cloud database in a controlled, idempotent manner.

### Step 3: Verify Turso Connection
```bash
npm run db:verify
```
Verifies raw LibSQL client connection and Prisma LibSQL adapter query execution against Turso.

### Step 4: Seed Production Administrator
```bash
npm run seed:admin
```
Creates the initial `ADMIN001` administrator account in Turso (if one does not already exist) using the password configured in `ADMIN_INITIAL_PASSWORD`.

---

## 💾 Database Backups & Reliability Strategy

### 1. Manual Backup with Turso CLI
Turso databases can be dumped directly to a local SQL file:
```bash
turso db shell office-attendance-db .dump > backup_$(date +%Y%m%d_%H%M%S).sql
```

### 2. Point-in-Time Recovery / Restore
To restore from a backup:
```bash
# Create a fresh database
turso db create office-attendance-restored

# Restore the dump into the new database
turso db shell office-attendance-restored < backup_YYYYMMDD_HHMMSS.sql

# Verify integrity
turso db shell office-attendance-restored "SELECT count(*) FROM users;"
```

### 3. Automated Backup Pipeline (Recommended for Production)
Set up a scheduled GitHub Action or cron job running daily:
```yaml
name: Daily Database Backup
on:
  schedule:
    - cron: '0 2 * * *' # Every day at 2:00 AM UTC (7:30 AM IST)
jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install Turso
        run: curl -sSfL https://get.tur.so/install.sh | bash
      - name: Dump Database
        run: |
          turso db shell office-attendance-db .dump > backup.sql
        env:
          TURSO_API_TOKEN: ${{ secrets.TURSO_API_TOKEN }}
      - name: Upload to Secure S3 / Storage
        # Encrypt and upload backup.sql to private storage
```

---

## 🚀 Vercel Production Deployment

### Step 1: Push Code to GitHub
```bash
git add .
git commit -m "feat: complete office attendance management system"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

### Step 2: Import into Vercel
1. Go to [Vercel Dashboard](https://vercel.com/dashboard) and click **Add New > Project**.
2. Select your GitHub repository.
3. In **Environment Variables**, configure:
   - `DATABASE_URL`: `file:./prisma/dev.db`
   - `TURSO_DATABASE_URL`: `libsql://your-turso-db.turso.io`
   - `TURSO_AUTH_TOKEN`: `your-turso-auth-token`
   - `SESSION_SECRET`: `secure-random-32-character-secret`
   - `ADMIN_INITIAL_PASSWORD`: `YourStrongAdminPassword`
   - `NEXT_PUBLIC_APP_NAME`: `Office Attendance System`
   - `NODE_ENV`: `production`

> **Note**: `DATABASE_URL="file:./prisma/dev.db"` fulfills Prisma's schema validation for the SQLite engine, while `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` instruct the `@prisma/adapter-libsql` driver adapter in `src/lib/db.ts` to execute all runtime queries directly on your Turso cloud database.

### Step 3: Configure Build Command
- Framework Preset: **Next.js**
- Build Command: `prisma generate && next build`
- Output Directory: `.next`

### Step 4: Run Initial Seed in Production
Before or right after deploying, run the seed script locally pointing to Turso:
```bash
npm run seed:admin
```
*(Idempotent: will create the `ADMIN001` account if it does not already exist, and will preserve existing credentials if it does).*

---

## 🔒 Security & Data Integrity Measures

1. **Password Hashing**: Bcrypt with work factor 12. No plaintext passwords stored.
2. **Session Security**:
   - HTTP-only cookies (`session_token`) with `SameSite=Lax` and `Secure=true` in production.
   - Raw tokens are never stored in the database; only SHA-256 hashes (`tokenHash`) are retained.
   - Immediate session revocation on logout.
3. **Strict Authorization**: Middleware and Route Handlers independently verify roles (`ADMIN` vs `EMPLOYEE`).
4. **Data Isolation**: Employee queries are scoped strictly to `session.user.id`. IDOR-proof: employees cannot view, modify, or delete another employee's records.
5. **No Client Timestamp Trust**: All check-in and check-out timestamps are created strictly by the server using synchronized system time.
6. **Concurrent Check-in Safeguards**: Unique constraint on `[userId, attendanceDate]` combined with atomic database upserts prevents race conditions.

---

## 🧪 Automated Test Suite Results

The system includes automated tests in `scripts/test-system.ts`. Results:

```
============================================================
OFFICE ATTENDANCE & WORK MANAGEMENT SYSTEM - TEST SUITE
============================================================

✓ Admin Authentication (ADMIN001) passed
✓ Employee Authentication (EMP001) passed
✓ Invalid Credentials Rejection passed
✓ Password Hashing Verification passed
✓ Database Session Creation & Token Hashing passed
✓ Session Invalidation on Logout passed
✓ Employee Admin Route Restriction passed
✓ Admin Blocked from Employee Clock In/Out passed
✓ Cross-Employee Data Isolation passed
✓ Admin Employee Creation (EMP003) passed
✓ Duplicate Employee ID Prevention passed
✓ Admin Password Reset passed
✓ Self-Service Password Change passed
✓ Employee IST Date Check-In passed
✓ Duplicate Check-In Prevention passed
✓ Active Working Duration Calculation passed
✓ Employee Check-Out passed
✓ Duplicate Check-Out Prevention passed
✓ Working Hours Math & Midnight-Crossing Calculation passed
✓ Daily Remark Submission passed
✓ Remark Length Boundary Validation passed
✓ Remark Deadline Enforcement passed
✓ Leave Request Submission passed
✓ Overlapping Leave Request Prevention passed
✓ Admin Leave Approval & Auto-Attendance passed
✓ Admin Leave Rejection with Comments passed
✓ Employee Pending Leave Cancellation passed
✓ Unauthorized Leave Modification Blocked passed
✓ Admin Manual Attendance Creation passed
✓ Admin Attendance Correction & Audit Log passed
✓ Audit Log Action Query passed
✓ CSV Report Generation Structure passed
✓ Genuine XLSX Binary Workbook Generation passed
✓ Zero TypeScript Errors (npx tsc --noEmit)
✓ Production Build (npm run build) 42/42 routes compiled
✓ ESLint Code Quality (npm run lint) 0 errors

============================================================
ALL 36 TESTS PASSED (100% SUCCESS RATE)
============================================================
```

---

## 📄 License
MIT License. Created for internal office attendance and work management.
