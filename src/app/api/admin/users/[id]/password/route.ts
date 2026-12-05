import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { viewPassword } from "@/lib/users";

/** GET — the staff user's current password (decrypted), for /admin → Users. Super admins only (enforced in viewPassword). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const actor = await requireApi("users");
    return viewPassword(decodeURIComponent((await params).id), actor);
  });
}
