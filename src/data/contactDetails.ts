/**
 * AFA Store contact details, in one place. Used by the Contact Us page, the footer and the WhatsApp enquiry links.
 * These are the owner's confirmed details: do not add opening hours or other business facts that have not been confirmed.
 */
export const BUSINESS = {
  name: 'AFA Store',
  phoneDisplay: '+94 75 565 3150',
  phoneTel: '+94755653150',
  /** Digits only, country code first, no "+". */
  whatsappNumber: '94755653150',
  whatsappUrl: 'https://wa.me/94755653150',
  email: 'afastore9955@gmail.com',
  address: '4B, T.B. Thennakoon Mawatha, Kandy, Sri Lanka',
  landmark: 'Near Odel Mall',
  mapsUrl: 'https://maps.app.goo.gl/8U8FNNahJSSCYEyK7?g_st=aw',
  /** Only confirmed hours. Add other days here once the owner confirms them. */
  hours: [{ day: 'Saturday', time: '10:30 AM – 9:30 PM' }],
} as const

export type SocialId = 'facebook' | 'instagram' | 'tiktok' | 'youtube'

export const SOCIAL_LINKS: readonly { id: SocialId; label: string; url: string }[] = [
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/share/1dtHYKcknV/' },
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/afa_store__?psln=MTduczgwYzNoY3hiag==' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@afastore_05?_r=1&_t=ZS-9B1Mb0KJlUV' },
]

/** Subjects of the contact form. `key` is what a /contact?subject=<key> link can preselect. */
export const CONTACT_SUBJECTS = [
  { key: 'product', label: 'Product Inquiry' },
  { key: 'order', label: 'Order Inquiry' },
  { key: 'new-iphone', label: 'New iPhone Availability' },
  { key: 'pre-owned', label: 'Pre-Owned iPhone Inquiry' },
  { key: 'warranty', label: 'Warranty & Support' },
  { key: 'other', label: 'Other' },
] as const

export type SubjectKey = (typeof CONTACT_SUBJECTS)[number]['key']

export function subjectFromKey(key: string | null): SubjectKey | '' {
  return CONTACT_SUBJECTS.find((s) => s.key === key)?.key ?? ''
}
