import { NextResponse } from "next/server";
import { clientIp, rateLimit, readJson } from "@/lib/api";
import { recordClientEvent } from "@/lib/analytics";
import { StoreError } from "@/lib/store";

/** Browser analytics beacon: session / pageview / cart / contact events. Always answers 204. */
export async function POST(req: Request) {
  try {
    rateLimit(`collect:${clientIp(req)}`, 300, 60_000);
    const body = await readJson<Record<string, unknown>>(req, 8_000);
    await recordClientEvent(body, req);
  } catch (err) {
    if (err instanceof StoreError && err.status === 429) return new NextResponse(null, { status: 429 });
    // Analytics must never break the shop, so anything else is ignored.
  }
  return new NextResponse(null, { status: 204 });
}
