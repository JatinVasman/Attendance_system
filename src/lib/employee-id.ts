import crypto from "crypto";
import { prisma } from "./db";

/** Next free EMPnnn code. Based on the highest existing number, so deletions never cause a clash. */
export async function generateEmployeeCode(): Promise<string> {
  const users = await prisma.user.findMany({
    where: { employeeCode: { startsWith: "EMP" } },
    select: { employeeCode: true },
  });
  const highest = users.reduce((max, { employeeCode }) => {
    const match = /^EMP(\d+)$/.exec(employeeCode);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `EMP${String(highest + 1).padStart(3, "0")}`;
}

const PASSWORD_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

export function generateTempPassword(): string {
  return Array.from({ length: 12 }, () => PASSWORD_CHARS[crypto.randomInt(PASSWORD_CHARS.length)]).join("");
}
