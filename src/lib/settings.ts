import { prisma } from "./db";
import { parsePolicy, SETTING_DEFAULTS, type Policy, type RawSettings, type SettingKey } from "./policy";

export async function getRawSettings(): Promise<RawSettings> {
  const rows = await prisma.setting.findMany();
  const result: Record<string, string> = { ...SETTING_DEFAULTS };
  for (const row of rows) if (row.key in SETTING_DEFAULTS) result[row.key] = row.value;
  return result as RawSettings;
}

export async function getPolicy(): Promise<Policy> {
  return parsePolicy(await getRawSettings());
}

export async function setSetting(key: SettingKey, value: string): Promise<void> {
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}
