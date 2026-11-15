import { z } from "zod";

/** Account deletion input (FR-011): who to delete and the email typed to confirm it. */
export const deleteAccountInput = z.object({
  userId: z.string().min(1).max(100),
  /** The account's current email, typed by the person deleting it. */
  confirmEmail: z.string().trim().toLowerCase().max(320),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountInput>;
