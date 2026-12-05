import { handle, readJson } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { StoreError } from "@/lib/store";
import { bookShipment, cancelShipment, refreshShipment, setShipmentStatus, type BookInput } from "@/lib/shipping";

/**
 * POST — Leopard Courier actions for one order:
 *   { action: "book", weightGrams, pieces, codAmount, destinationCity, destinationCityId?, notes }
 *   { action: "refresh" }            pull the latest tracking status
 *   { action: "status", status }     set the status by hand (e.g. from a call with the rider)
 *   { action: "cancel" }             cancel a booking that hasn't left yet
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireApi("orders");
    const id = decodeURIComponent((await params).id);
    const body = await readJson<BookInput & { action?: string; status?: string }>(req, 4_000);
    switch (body.action) {
      case "book":
        return bookShipment(id, body, user.username);
      case "refresh":
        return refreshShipment(id, user.username);
      case "status":
        return setShipmentStatus(id, body.status, user.username);
      case "cancel":
        return cancelShipment(id, user.username);
      default:
        throw new StoreError("Unknown action");
    }
  });
}
