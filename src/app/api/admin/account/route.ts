import { NextResponse } from "next/server";
import { store, StoreError } from "@/lib/store";
import { handle } from "@/lib/api";
import { getSessionUser, hashPassword, passwordProblem, publicUser, verifyPassword } from "@/lib/admin-session";
import { cookieOptions, createSessionToken, SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/auth";

/** GET — the signed-in user. */
export async function GET() {
  return handle(async () => {
    const user = await getSessionUser();
    if (!user) throw new StoreError("Not signed in", 401);
    return publicUser(user);
  });
}

/** PUT { currentPassword, newPassword } — any signed-in user can change their own password. */
export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (user.role !== "super_admin") {
    return NextResponse.json({ error: "Staff passwords are managed by the Admin in /admin → Users. Ask your admin to change it." }, { status: 403 });
  }
  const res = await handle(async () => {
    const { currentPassword, newPassword } = (await req.json()) as { currentPassword?: string; newPassword?: string };
    if (!(await verifyPassword(String(currentPassword || ""), user.passwordHash))) throw new StoreError("Your current password is wrong", 400);
    const problem = passwordProblem(String(newPassword || ""));
    if (problem) throw new StoreError(problem);
    const hash = await hashPassword(String(newPassword));
    const updated = await store.transaction("users", (items) => {
      const next = items.map((u) => (u.id === user.id ? { ...u, passwordHash: hash, sessionVersion: u.sessionVersion + 1, updatedAt: new Date().toISOString() } : u));
      return { items: next, result: next.find((u) => u.id === user.id)! };
    });
    return { ok: true, sessionVersion: updated.sessionVersion };
  });
  if (res.ok) {
    // Other sessions are signed out; keep this one by issuing a fresh cookie.
    const { sessionVersion } = (await res.clone().json()) as { sessionVersion: number };
    res.cookies.set(SESSION_COOKIE, await createSessionToken({ uid: user.id, v: sessionVersion }), cookieOptions(req, SESSION_TTL_SECONDS));
  }
  return res;
}
