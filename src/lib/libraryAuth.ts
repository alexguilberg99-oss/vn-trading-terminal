import { cookies } from "next/headers";
import { query } from "./db";
import { CUSTOMER_COOKIE, hashToken, isAccessAllowed } from "./paidAccess";

export async function isLibraryAuthed() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE)?.value;
  if (!token) return false;
  const tokenHash = hashToken(token);
  const rows = await query<any>(
    `SELECT c.access_status
     FROM paid_session s JOIN paid_customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1 AND s.expires_at > now() LIMIT 1`,
    [tokenHash]
  );
  const row = rows[0];
  return !!row && isAccessAllowed(row.access_status);
}
