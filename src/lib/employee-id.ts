import { prisma } from "./db";

export async function generateEmployeeCode(): Promise<string> {
  const count = await prisma.user.count({ where: { role: "EMPLOYEE" } });
  const nextNum = count + 1;
  return `EMP${String(nextNum).padStart(3, "0")}`;
}

export function generateTempPassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let password = "";
  for (let i = 0; i < 10; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return "Tmp@" + password;
}
