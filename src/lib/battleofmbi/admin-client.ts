import { bgmiApi } from "@/lib/battleofmbi/client";
import { firebaseAuth } from "@/lib/firebase/client";

/** Calls a Battle of MBI admin route with the website's Firebase admin ID token. */
export async function adminApi<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = (await firebaseAuth.currentUser?.getIdToken()) ?? null;
  return bgmiApi<T>(path, { ...options, token });
}
