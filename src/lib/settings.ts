import { prisma } from "./db";

const DEFAULT_SETTINGS: Record<string, string> = {
  officeName: "My Office",
  officeStartTime: "10:00",
  officeEndTime: "18:00",
  timezone: "Asia/Kolkata",
  weeklyOffDays: "0",
  lateArrivalThreshold: "10:00",
  remarkDeadlineHour: "21",
  attendanceCorrectionEnabled: "true",
};

export async function getSetting(key: string): Promise<string> {
  const setting = await prisma.setting.findUnique({ where: { key } });
  return setting?.value ?? DEFAULT_SETTINGS[key] ?? "";
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const settings = await prisma.setting.findMany();
  const result = { ...DEFAULT_SETTINGS };
  for (const s of settings) {
    result[s.key] = s.value;
  }
  return result;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}
