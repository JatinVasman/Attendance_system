/** Travel expense rules. Pure and isomorphic. Amounts are whole paise. */
export const MAX_EXPENSE_PAISE = 100_000_00;

/** "120.5" → 12050. Null for anything that is not a plain rupee amount. */
export function parseRupees(text: string): number | null {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function formatRupees(paise: number): string {
  return rupees.format(paise / 100);
}
