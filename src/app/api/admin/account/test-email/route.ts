import { getSessionUser } from "@/lib/admin-session";
import { handle, rateLimit } from "@/lib/api";
import { otpProvider, sendTestEmail, smtpConfigured } from "@/lib/otp";
import { StoreError } from "@/lib/store";

/** GET → SMTP status. POST → send a test email to the signed-in admin's own address. */
export async function GET() {
  return handle(async () => {
    if (!(await getSessionUser())) throw new StoreError("Not signed in", 401);
    return { provider: otpProvider(), smtpConfigured: smtpConfigured(), host: process.env.SMTP_HOST || null };
  });
}

export async function POST() {
  return handle(async () => {
    const user = await getSessionUser();
    if (!user) throw new StoreError("Not signed in", 401);
    if (!user.email) throw new StoreError("Add your email address first");
    rateLimit(`smtp-test:${user.id}`, 5, 10 * 60_000);
    try {
      await sendTestEmail(user.email);
    } catch (err) {
      throw new StoreError(`Email failed: ${(err as Error).message}`, 502);
    }
    return { ok: true, to: user.email };
  });
}
