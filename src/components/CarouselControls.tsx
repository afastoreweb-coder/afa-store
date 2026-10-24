import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { HeroPhone } from '../data/heroPhones'

interface Props {
  phones: HeroPhone[]
  active: number
  autoplay: boolean
  paused: boolean
  onSelect: (index: number) => void
  onStep: (dir: 1 | -1) => void
}

export default function CarouselControls({ phones, active, autoplay, paused, onSelect, onStep }: Props) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <div className="controls">
      <div className="counter" aria-live="off">
        {pad(active + 1)} <span>/ {pad(phones.length)}</span>
      </div>
      <div className="dots">
        {phones.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-label={`Show ${p.name}`}
            aria-current={i === active}
            onClick={() => onSelect(i)}
          >
            <span className={i === active ? 'on' : ''}>
              {i === active && autoplay && (
                <i key={active} className={paused ? 'bar paused' : 'bar'} />
              )}
              {i === active && !autoplay && <i className="bar full" />}
            </span>
          </button>
        ))}
      </div>
      <div className="arrows">
        <button type="button" className="icon-btn outlined" aria-label="Previous phone" onClick={() => onStep(-1)}>
          <ChevronLeft size={18} />
        </button>
        <button type="button" className="icon-btn outlined" aria-label="Next phone" onClick={() => onStep(1)}>
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )
}
