import { formatPrice } from '../data/iphones'
import { BUSINESS } from '../data/contactDetails'

/**
 * WhatsApp enquiries.
 *
 * The shop's WhatsApp number comes from src/data/contactDetails.ts. To use a different number (for example while
 * testing), set it in your .env file, digits only with the country code and no "+", spaces or dashes:
 *
 *   VITE_WHATSAPP_NUMBER=94XXXXXXXXX
 */
const raw = import.meta.env.VITE_WHATSAPP_NUMBER
const digits = typeof raw === 'string' ? raw.replace(/\D/g, '') : ''

/** The business WhatsApp number: the .env override when valid, otherwise the confirmed shop number. */
export const whatsappNumber: string = digits.length >= 8 ? digits : BUSINESS.whatsappNumber

/** Enquiry link for one iPhone in one colour. Price is only mentioned when it is confirmed. */
export function buildWhatsAppUrl(model: string, colour: string | undefined, price: number | null, storage?: string): string {
  const colourPart = [colour, storage].filter(Boolean).length ? ` in ${[colour, storage].filter(Boolean).join(', ')}` : ''
  const pricePart = price != null ? ` (listed from ${formatPrice(price)})` : ''
  const message =
    `Hi AFA iPhone Store! I'm interested in the ${model}${colourPart}${pricePart}. ` +
    `Could you please confirm the price, availability, and storage options?`
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}
