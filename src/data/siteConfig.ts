/**
 * Home page content the owner can edit in one place.
 *
 * TRUST_ITEMS: keep these short and only claim what AFA iPhone Store has confirmed. Wording is deliberately general
 * (no numbers, no warranty length, no delivery times). Add specifics only after the owner confirms them.
 */
export const TRUST_ITEMS = [
  { id: 'authentic', title: 'Authentic products', text: 'Apple products you can rely on.' },
  { id: 'delivery', title: 'Delivery', text: 'Ask us about delivery to your area.' },
  { id: 'support', title: 'Customer support', text: 'Talk to the team before and after you buy.' },
  { id: 'whatsapp', title: 'Order on WhatsApp', text: 'Send an enquiry from any product.' },
] as const
