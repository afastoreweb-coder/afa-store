import { Link } from 'react-router-dom'
import MaskLine from '../components/MaskLine'

export default function ComingSoon({ title }: { title: string }) {
  return (
    <main className="page-center">
      <h1>
        <MaskLine key={title}>{title}</MaskLine>
      </h1>
      <p className="desc">This page is coming soon.</p>
      <Link to="/" className="primary-btn">
        Back to home
      </Link>
    </main>
  )
}
