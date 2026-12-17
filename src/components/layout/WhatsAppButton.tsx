import { Icon } from "@/components/ui/Icon";
import { waLink } from "@/lib/utils";

/** Floating "Chat on WhatsApp" button, bottom-right on every storefront page. */
export function WhatsAppButton({ number, brandName }: { number: string; brandName: string }) {
  return (
    <a
      href={waLink(number, `Hi ${brandName}, I want to ask about a product.`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${brandName} on WhatsApp`}
      className="group fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-[#25d366] p-3.5 text-white shadow-[0_12px_30px_-8px_rgba(37,211,102,0.7)] transition hover:bg-[#1fb457] sm:bottom-6 sm:right-6"
    >
      <span className="relative grid place-items-center">
        <span className="absolute h-9 w-9 animate-ping rounded-full bg-white/40 [animation-duration:2.5s]" aria-hidden="true" />
        <Icon name="whatsapp" size={26} />
      </span>
      <span className="hidden pr-1 text-sm font-bold sm:inline">Chat with us</span>
    </a>
  );
}
