import { Outlet, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import AuthPage from './pages/AuthPage'
import ComingSoon from './pages/ComingSoon'
import IPhone18ProMax from './pages/IPhone18ProMax'
import IPhoneFold from './pages/IPhoneFold'
import { IPHONE_18_PRO_MAX_PATH, IPHONE_FOLD_PATH } from './data/routes'
import { footerGroups } from './data/footerConfig'
import Contact from './pages/Contact'
import IPhones from './pages/IPhones'
import Mac from './pages/Mac'
import AllProducts from './pages/AllProducts'
import Wishlist from './pages/Wishlist'
import ProductDetail from './pages/ProductDetail'
import CategoryPage from './pages/CategoryPage'
import { useCatalogue } from './data/CatalogueContext'

// Menu links that do not have their own route yet get a placeholder page.
// The footer's Support links (FAQs, Warranty, Shipping & Returns) keep working this way now that the navbar no longer has a Support menu.
const ownRoutes = ['/iphones', '/compare', '/contact', '/about', '/store', '/login', '/signup', '/wishlist']
const extraLinks = footerGroups
  .flatMap((g) => g.links)
  .filter((i, idx, all) => !ownRoutes.includes(i.to) && !i.to.startsWith('/store/') && all.findIndex((x) => x.to === i.to) === idx)

function Layout() {
  return (
    <>
      <Navbar />
      <Outlet />
      <Footer />
    </>
  )
}

export default function App() {
  const { status, iphoneProducts, macProducts, ipadProducts, watchProducts, airpodsProducts, accessoryProducts } = useCatalogue()
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/iphones" element={<IPhones />} />
        <Route path={IPHONE_18_PRO_MAX_PATH} element={<IPhone18ProMax />} />
        <Route path={IPHONE_FOLD_PATH} element={<IPhoneFold />} />
        {/* Buy on the catalogue opens the model's page. Models without a dedicated page yet get the same placeholder as other upcoming pages. */}
        {iphoneProducts
          .filter((p) => p.detailPath !== IPHONE_18_PRO_MAX_PATH)
          .map((p) => (
            <Route key={p.id} path={p.detailPath} element={<ProductDetail product={p} />} />
          ))}
        <Route path="/store/mac" element={<Mac />} />
        <Route
          path="/store/ipad"
          element={<CategoryPage title="iPad" intro="iPad models for study, work and creativity." products={ipadProducts} returnTo="/store/ipad" searchLabel="Search iPad models" />}
        />
        <Route
          path="/store/apple-watch"
          element={<CategoryPage title="Apple Watch" intro="Apple Watch models and bands." products={watchProducts} returnTo="/store/apple-watch" searchLabel="Search Apple Watch models" />}
        />
        <Route
          path="/store/airpods"
          element={<CategoryPage title="AirPods" intro="AirPods for every listener." products={airpodsProducts} returnTo="/store/airpods" searchLabel="Search AirPods" />}
        />
        <Route
          path="/store/accessories"
          element={<CategoryPage title="Accessories" intro="Cases, chargers and more." products={accessoryProducts} returnTo="/store/accessories" searchLabel="Search accessories" />}
        />
        {macProducts.map((p) => (
          <Route key={p.id} path={p.detailPath} element={<ProductDetail product={p} />} />
        ))}
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/compare" element={<ComingSoon title="Compare" />} />
        <Route path="/about" element={<ComingSoon title="About" />} />
        <Route path="/contact" element={<Contact />} />
        {extraLinks.map((i) => (
          <Route key={i.to} path={i.to} element={<ComingSoon title={i.label} />} />
        ))}
        <Route path="/store" element={<AllProducts />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        {/* While the catalogue is still loading a product address may not be registered yet, so do not flash "not found". */}
        <Route path="*" element={status === 'loading' ? <main className="cat-page" aria-busy="true" /> : <ComingSoon title="Page not found" />} />
      </Route>
    </Routes>
  )
}
