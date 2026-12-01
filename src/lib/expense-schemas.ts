import { z } from "zod";
import { MAX_EXPENSE_PAISE, parseRupees } from "./expenses";

const MESSAGE = "Enter an amount in rupees, such as 120 or 120.50";

export const expenseFields = {
  /** Sent as typed and stored as paise, so no amount passes through floating point. */
  amount: z.string(MESSAGE).transform((text, ctx) => {
    const paise = parseRupees(text);
    if (paise === null || paise <= 0) {
      ctx.addIssue({ code: "custom", message: MESSAGE });
      return z.NEVER;
    }
    if (paise > MAX_EXPENSE_PAISE) {
      ctx.addIssue({ code: "custom", message: "A single day is limited to ₹1,00,000" });
      return z.NEVER;
    }
    return paise;
  }),
  description: z.string().trim().min(1, "Describe the travel").max(200, "Description is limited to 200 characters"),
};
