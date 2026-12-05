import "server-only";
import { StoreError } from "@/lib/store";
import type { CourierSettings, ShipmentStatus } from "@/types/catalog";

/*
 * Leopards Courier merchant API client.
 *
 * Credentials: LEOPARDS_API_KEY / LEOPARDS_API_PASSWORD (env, preferred) or Admin → Site & Checkout → Courier.
 * Mode "mock" (default until keys exist) simulates booking and tracking so staff can use the workflow
 * before the account is live. All request/response field names are mapped in this one file:
 * VERIFY them against the API documentation issued with your Leopards merchant account before the first
 * live booking (endpoints: bookPacket, trackBookedPacket, getAllCities, cancelBookedPackets).
 */

type Config = CourierSettings["leopards"];

export interface BookingInput {
  orderNumber: string;
  weightGrams: number;
  pieces: number;
  codAmount: number;
  destinationCity: string;
  /** Leopards city id; looked up from destinationCity when empty */
  destinationCityId?: string;
  consignee: { name: string; phone: string; email: string; address: string };
  instructions: string;
}

export interface BookingResult {
  trackingNumber: string;
  slipUrl: string | null;
  mode: "mock" | "live";
}

export interface TrackingResult {
  status: ShipmentStatus;
  detail: string;
  mode: "mock" | "live";
}

export function credentials(cfg: Config) {
  return {
    apiKey: process.env.LEOPARDS_API_KEY || cfg.apiKey,
    apiPassword: process.env.LEOPARDS_API_PASSWORD || cfg.apiPassword,
  };
}

/** Live only when selected AND credentials exist; otherwise mock. */
export function effectiveMode(cfg: Config): "mock" | "live" {
  const c = credentials(cfg);
  return cfg.mode === "live" && c.apiKey && c.apiPassword ? "live" : "mock";
}

export function trackingUrl(cfg: Config, cn: string): string {
  return (cfg.trackingUrlTemplate || "https://www.leopardscourier.com/leopards-tracking?cn={cn}").replace("{cn}", encodeURIComponent(cn));
}

/** Map Leopards' free-text packet status to our shipment status. */
export function mapStatus(text: string): ShipmentStatus {
  const t = text.toLowerCase();
  if (/cancel/.test(t)) return "cancelled";
  if (/return/.test(t)) return "returned";
  if (/out for delivery|on route|delivery in process|with rider/.test(t)) return "out_for_delivery";
  if (/delivered/.test(t)) return "delivered";
  if (/dispatch|arriv|transit|picked|received at|in process|on the way/.test(t)) return "in_transit";
  return "booked";
}

async function call<T>(cfg: Config, endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const { apiKey, apiPassword } = credentials(cfg);
  const base = (cfg.baseUrl || "https://merchantapi.leopardscourier.com/api/").replace(/\/?$/, "/");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const res = await fetch(`${base}${endpoint}/format/json/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ api_key: apiKey, api_password: apiPassword, ...payload }),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => null)) as (T & { status?: number; error?: unknown }) | null;
    if (!res.ok || !data) throw new StoreError(`Leopards API error (HTTP ${res.status})`, 502);
    if (Number(data.status) !== 1) {
      const msg = typeof data.error === "string" ? data.error : JSON.stringify(data.error ?? "unknown error");
      throw new StoreError(`Leopards: ${msg}`, 502);
    }
    return data;
  } catch (err) {
    if (err instanceof StoreError) throw err;
    throw new StoreError(`Couldn't reach Leopards Courier (${(err as Error).name === "AbortError" ? "timed out" : (err as Error).message})`, 502);
  } finally {
    clearTimeout(timer);
  }
}

let cityCache: { at: number; cities: { id: string; name: string }[] } | null = null;

async function cityId(cfg: Config, name: string): Promise<string> {
  if (!cityCache || Date.now() - cityCache.at > 24 * 3600_000) {
    const data = await call<{ city_list?: { id: number | string; name: string }[] }>(cfg, "getAllCities", {});
    cityCache = { at: Date.now(), cities: (data.city_list ?? []).map((c) => ({ id: String(c.id), name: c.name })) };
  }
  const want = name.trim().toLowerCase();
  const hit = cityCache.cities.find((c) => c.name.trim().toLowerCase() === want) ?? cityCache.cities.find((c) => c.name.toLowerCase().startsWith(want));
  if (!hit) throw new StoreError(`Leopards doesn't recognise the city "${name}". Enter the Leopards city ID manually.`, 400);
  return hit.id;
}

export async function book(cfg: Config, input: BookingInput): Promise<BookingResult> {
  if (effectiveMode(cfg) === "mock") {
    return { trackingNumber: `MOCKLE${Date.now().toString().slice(-8)}`, slipUrl: null, mode: "mock" };
  }
  const destination = input.destinationCityId || (await cityId(cfg, input.destinationCity));
  const data = await call<{ track_number?: string; slip_link?: string }>(cfg, "bookPacket", {
    booked_packet_weight: input.weightGrams,
    booked_packet_no_piece: input.pieces,
    booked_packet_collect_amount: input.codAmount,
    booked_packet_order_id: input.orderNumber,
    origin_city: cfg.originCity || "self",
    destination_city: destination,
    shipment_name_eng: cfg.shipperName || "self",
    shipment_email: cfg.shipperEmail || "self",
    shipment_phone: cfg.shipperPhone || "self",
    shipment_address: cfg.shipperAddress || "self",
    consignment_name_eng: input.consignee.name,
    consignment_email: input.consignee.email || "",
    consignment_phone: input.consignee.phone,
    consignment_address: input.consignee.address,
    special_instructions: input.instructions || "Handle with care",
  });
  if (!data.track_number) throw new StoreError("Leopards didn't return a tracking number", 502);
  return { trackingNumber: data.track_number, slipUrl: data.slip_link ?? null, mode: "live" };
}

/** In mock mode each refresh moves the parcel one step forward so the whole flow can be practised. */
const MOCK_NEXT: Partial<Record<ShipmentStatus, ShipmentStatus>> = { booked: "in_transit", in_transit: "out_for_delivery", out_for_delivery: "delivered" };

export async function track(cfg: Config, trackingNumber: string, current: ShipmentStatus, mode: "mock" | "live"): Promise<TrackingResult> {
  if (mode === "mock") {
    const next = MOCK_NEXT[current] ?? current;
    return { status: next, detail: `Simulated update: ${next.replace(/_/g, " ")}`, mode: "mock" };
  }
  const data = await call<{ packet_list?: { track_number?: string; booked_packet_status?: string }[] }>(cfg, "trackBookedPacket", { track_numbers: trackingNumber });
  const packet = data.packet_list?.find((p) => p.track_number === trackingNumber) ?? data.packet_list?.[0];
  if (!packet?.booked_packet_status) throw new StoreError("Leopards returned no tracking information yet", 502);
  return { status: mapStatus(packet.booked_packet_status), detail: packet.booked_packet_status, mode: "live" };
}

export async function cancel(cfg: Config, trackingNumber: string, mode: "mock" | "live"): Promise<void> {
  if (mode === "mock") return;
  await call(cfg, "cancelBookedPackets", { cn_numbers: trackingNumber });
}
