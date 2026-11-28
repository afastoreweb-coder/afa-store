
import './PromotionBanner.css'
import type { Banner } from '../types/catalogue'

import {
  Cpu,
  Camera,
  PanelsTopLeft,
  Smartphone,
  Battery,
  Sparkles,
} from 'lucide-react'

interface PromotionBannerProps {
  banner: Banner
}

const featureIcons = {
  cpu: Cpu,
  camera: Camera,
  display: PanelsTopLeft,
  smartphone: Smartphone,
  battery: Battery,
  default: Sparkles,
}

export default function PromotionBanner({ banner }: PromotionBannerProps) {
  if (!banner.active) return null

  return (
    <section className="promotion-banner">

      {/* Background product image */}
      <picture className="promotion-banner__background">
        {banner.mobileImageUrl && (
          <source
            media="(max-width: 640px)"
            srcSet={banner.mobileImageUrl}
          />
        )}

        <img
          src={banner.imageUrl}
          alt={banner.imageAlt || banner.title}
          loading="lazy"
        />
      </picture>

      <div className="promotion-banner__overlay" />

      {/* Banner content */}
      <div className="promotion-banner__content">

        {banner.subtitle && (
          <span className="promotion-banner__eyebrow">
            {banner.subtitle}
          </span>
        )}

        <h2>{banner.title}</h2>

        {banner.tagline && (
          <div className="promotion-banner__tagline">
            {banner.tagline}
          </div>
        )}

        {banner.description && (
          <p className="promotion-banner__description">
            {banner.description}
          </p>
        )}

        {/* Dynamic product features */}
        {banner.features?.length > 0 && (
          <div className="promotion-banner__features">
            {banner.features.map((feature, index) => {
              const iconKey =
                feature.icon?.toLowerCase() as keyof typeof featureIcons

              const FeatureIcon =
                featureIcons[iconKey] ?? featureIcons.default

              return (
                <div
                  className="promotion-banner__feature"
                  key={`${banner.id}-feature-${index}`}
                >
                  <span className="promotion-banner__feature-icon">
                    <FeatureIcon
                      size={38}
                      strokeWidth={1.7}
                    />
                  </span>

                  <strong>{feature.label}</strong>

                  <span className="promotion-banner__feature-description">
                    {feature.description}
                  </span>
                </div>
              )
            })}
          </div>
        )}

        {/* Storage options */}
        {banner.storageOptions?.length > 0 && (
          <div className="promotion-banner__storage">
            {banner.storageOptions.map((option, index) => (
              <span key={`${banner.id}-storage-${index}`}>
                {option}
              </span>
            ))}
          </div>
        )}

        {/* Additional highlights */}
        {banner.highlights?.length > 0 && (
          <div className="promotion-banner__highlights">
            {banner.highlights.map((item, index) => (
              <span key={`${banner.id}-highlight-${index}`}>
                {item}
              </span>
            ))}
          </div>
        )}

        {/* Explore button */}
        <a
          href={banner.destinationUrl || '/iphones'}
          className="promotion-banner__button"
        >
          {banner.buttonText || 'Explore Now'}
          <span aria-hidden="true">↗</span>
        </a>

      </div>
    </section>
  )
}
