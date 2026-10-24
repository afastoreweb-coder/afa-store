import { formatPrice } from '../data/iphones'

/**
 * WhatsApp enquiries.
 *
 * The shop's WhatsApp number is NOT stored in the code. Put it in your .env file, digits only with the
 * country code and no "+", spaces or dashes (for Sri Lanka: 94 followed by the number without the leading 0):
 *
 *   VITE_WHATSAPP_NUMBER=94XXXXXXXXX
 *
 * Until it is set, the WhatsApp icon on each card is shown but is not linked to anything.
 */
const raw = import.meta.env.VITE_WHATSAPP_NUMBER
const digits = typeof raw === 'string' ? raw.replace(/\D/g, '') : ''

/** The configured business number, or '' when none has been supplied yet. */
export const whatsappNumber: string = digits.length >= 8 ? digits : ''

/** Enquiry link for one iPhone in one colour. Price is only mentioned when it is confirmed. */
export function buildWhatsAppUrl(model: string, colour: string | undefined, price: number | null, storage?: string): string {
  const colourPart = [colour, storage].filter(Boolean).length ? ` in ${[colour, storage].filter(Boolean).join(', ')}` : ''
  const pricePart = price != null ? ` (listed from ${formatPrice(price)})` : ''
  const message =
    `Hi AFA iPhone Store! I'm interested in the ${model}${colourPart}${pricePart}. ` +
    `Could you please confirm the price, availability, and storage options?`
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}
