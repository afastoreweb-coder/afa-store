import { Link } from 'react-router-dom'

/** Shown for any address that is not a page and not a product (for example a mistyped or removed product link). */
export default function NotFound() {
  return (
    <main className="page-center">
      <h1>Page not found</h1>
      <p className="desc">We could not find the page or product you were looking for. It may have been moved or removed.</p>
      <div className="pd-actions" style={{ justifyContent: 'center' }}>
        <Link to="/" className="primary-btn">
          Back to home
        </Link>
        <Link to="/store" className="secondary-btn">
          Browse all products
        </Link>
      </div>
    </main>
  )
}
