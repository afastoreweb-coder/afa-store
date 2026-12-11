import type { LucideIcon } from 'lucide-react'
import { ArrowUp } from 'lucide-react'
import CountUp from './CountUp'

export type SummaryTone = 'gold' | 'green' | 'red'

interface Props { label: string; value: string; note: string; icon: LucideIcon; tone: SummaryTone }

export default function SummaryCard({ label, value, note, icon: Icon, tone }: Props) {
  return (
    <article className={`adm-card adm-stat adm-tone-${tone}`}>
      <div className="adm-stat-icon"><Icon size={30} aria-hidden="true" /></div>
      <div className="adm-stat-body">
        <div className="adm-stat-label">{label}</div>
        <div className="adm-stat-value"><CountUp value={value} /></div>
        <div className="adm-stat-note"><ArrowUp size={15} aria-hidden="true" />{note}</div>
      </div>
    </article>
  )
}
