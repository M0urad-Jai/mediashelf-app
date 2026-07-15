import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";

/**
 * Returns the signed-in user's id, or null if there's no valid session.
 * Every API route below calls this instead of hardcoding a user id —
 * that's the only reason multi-user auth was a one-file change.
 */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

export const PASSWORD_MIN_LENGTH = 8;

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
}
