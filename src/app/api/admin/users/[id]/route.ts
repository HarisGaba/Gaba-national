import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { deleteUser, updateUser } from "@/lib/users";

type Ctx = { params: Promise<{ id: string }> };

/** PUT — edit a user. Include `password` to reset it (signs them out everywhere). */
export async function PUT(req: Request, { params }: Ctx) {
  return handle(async () => {
    const actor = await requireApi("users");
    return updateUser(decodeURIComponent((await params).id), await req.json(), actor);
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const actor = await requireApi("users");
    await deleteUser(decodeURIComponent((await params).id), actor);
    return { ok: true };
  });
}
