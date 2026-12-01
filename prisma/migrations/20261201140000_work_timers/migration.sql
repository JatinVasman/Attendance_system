-- CreateTable
CREATE TABLE "work_timers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL,
    "description" TEXT NOT NULL,
    CONSTRAINT "work_timers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "work_timers_userId_key" ON "work_timers"("userId");

