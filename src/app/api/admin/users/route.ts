import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { createUser, listUsers } from "@/lib/users";

export async function GET() {
  return handle(async () => {
    await requireApi("users");
    return listUsers();
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const actor = await requireApi("users");
    return createUser(await req.json(), actor);
  });
}
