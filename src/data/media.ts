/** iPhone 18 Pro Max hero video, streamed straight from Supabase Storage (bucket: product-videos). */
export const IPHONE_18_PRO_MAX_VIDEO_URL =
  'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-videos/iphone-18-pro-max.mp4'

/** The project's space photo: the live space scene (SpaceScene) of the iPhone 18 Pro Max page is drawn from it. */
export const SPACE_SCENE_IMAGE = '/hero/space-asteroids.jpg'

let warmVideo: HTMLVideoElement | null = null

/**
 * Starts downloading the video before the page opens (called when the visitor hovers, focuses
 * or touches the Learn more button), so it can start playing sooner. Runs once, never plays anything.
 */
export function warmUpIPhoneVideo(): void {
  if (warmVideo || typeof document === 'undefined') return
  const v = document.createElement('video')
  v.preload = 'auto'
  v.muted = true
  v.src = IPHONE_18_PRO_MAX_VIDEO_URL
  v.load()
  warmVideo = v
}

/** iPhone Fold hero video, streamed straight from Supabase Storage (bucket: product-videos). */
export const IPHONE_FOLD_VIDEO_URL =
  'https://wbfrnfpxvvrfyxmbumvu.supabase.co/storage/v1/object/public/product-videos/iphone-fold-hero-video.mp4'
