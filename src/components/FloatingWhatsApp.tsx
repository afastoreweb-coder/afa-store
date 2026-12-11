import { whatsappNumber } from '../lib/whatsapp'
import WhatsAppLogo from './WhatsAppLogo'
import './FloatingWhatsApp.css'

/** The exact opening message. The customer reviews it and presses Send themselves; nothing is ever sent automatically. */
export const FLOATING_WHATSAPP_MESSAGE =
  "Hi AFA Store! I'm interested in purchasing a product. Could you help me with the details?"

/**
 * Floating WhatsApp contact button, mounted once in the customer Layout (App.tsx), so it shows on every storefront page
 * and never on the admin dashboard or admin login. It reuses the same AFA Store number as every product enquiry
 * (`whatsappNumber` in lib/whatsapp.ts, which comes from data/contactDetails.ts).
 *
 * https://wa.me/<number>?text=<message> is WhatsApp's official click-to-chat link: it opens WhatsApp (app or Web)
 * with the text typed into the message box, and does not send it.
 */
export default function FloatingWhatsApp() {
  if (!whatsappNumber) return null
  const href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(FLOATING_WHATSAPP_MESSAGE)}`
  return (
    <a
      className="fwa"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with AFA Store on WhatsApp"
    >
      <WhatsAppLogo />
    </a>
  )
}
