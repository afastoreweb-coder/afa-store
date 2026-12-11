import { Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import PageTransition from './components/PageTransition'
import ScrollProgress from './components/ScrollProgress'
import FloatingWhatsApp from './components/FloatingWhatsApp'
import { useHeartBurst } from './lib/useHeartBurst'
import Home from './pages/Home'
import LoginPage from './pages/auth/LoginPage'
import AdminLoginPage from './pages/auth/AdminLoginPage'
import AdminPinPage from './pages/auth/AdminPinPage'
import SignupPage from './pages/auth/SignupPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import ComingSoon from './pages/ComingSoon'
import Contact from './pages/Contact'
import IPhones from './pages/IPhones'
import Mac from './pages/Mac'
import AllProducts from './pages/AllProducts'
import Wishlist from './pages/Wishlist'
import ProductDetail from './pages/ProductDetail'
import IPad from './pages/IPad'
import AppleWatch from './pages/AppleWatch'
import AirPods from './pages/AirPods'
import Accessories from './pages/Accessories'
import PreOwnedCatalogue from './pages/PreOwnedCatalogue'
import PreOwnedDetail from './pages/PreOwnedDetail'
import { PRE_OWNED_PATH } from './data/routes'
import { useCatalogue } from './data/CatalogueContext'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'
import DashboardOverview from './admin/pages/DashboardOverview'
import ProductsManagement from './admin/pages/ProductsManagement'
import PreOwnedManagement from './admin/pages/PreOwnedManagement'
import StockManagement from './admin/pages/StockManagement'
import ShopSalesRecords from './admin/pages/ShopSalesRecords'
import HomepageManagement from './admin/pages/HomepageManagement'
import HeroSection from './admin/pages/HeroSection'
import LaptopDisplay from './admin/pages/LaptopDisplay'
import GeneralInformation from './admin/pages/GeneralInformation'
import ContactSocialSettings from './admin/pages/ContactSocialSettings'
import NotificationsSettings from './admin/pages/NotificationsSettings'
import SecurityAccount from './admin/pages/SecurityAccount'

function Layout() {
  useHeartBurst()
  return (
    <>
      <ScrollProgress />
      <Navbar />
      <PageTransition />
      <Footer />
      {/* One floating WhatsApp button for every customer page; the admin routes sit outside this Layout. */}
      <FloatingWhatsApp />
    </>
  )
}

export default function App() {
  const { status, iphoneProducts, macProducts, ipadProducts, watchProducts, airpodsProducts, accessoryProducts } = useCatalogue()
  return (
    <Routes>
      {/* Admin dashboard lives outside the customer Layout (no storefront navbar/footer). */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/pin" element={<AdminPinPage />} />
      <Route path="/admin" element={<DashboardOverview />} />
      <Route path="/admin/products" element={<ProductsManagement />} />
      <Route path="/admin/pre-owned" element={<PreOwnedManagement />} />
      <Route path="/admin/stock" element={<StockManagement />} />
      <Route path="/admin/shop-sales" element={<ShopSalesRecords />} />
      <Route path="/admin/homepage" element={<HomepageManagement />} />
      <Route path="/admin/homepage/hero" element={<HeroSection />} />
      <Route path="/admin/homepage/laptop" element={<LaptopDisplay />} />
      <Route path="/admin/settings/general" element={<GeneralInformation />} />
      <Route path="/admin/settings/contacts" element={<ContactSocialSettings />} />
      <Route path="/admin/settings/notifications" element={<NotificationsSettings />} />
      <Route path="/admin/settings/security" element={<SecurityAccount />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/iphones" element={<IPhones />} />
        <Route path="/iphone-18-pro-max" element={<ComingSoon title="Product details will be available soon" />} />
        <Route path="/iphone-fold" element={<ComingSoon title="Product details will be available soon" />} />
        {/* Buy on the catalogue opens the model's page. Models without a dedicated page yet get the same placeholder as other upcoming pages. */}
        {iphoneProducts
          .map((p) => (
            <Route key={p.id} path={p.detailPath} element={<ProductDetail product={p} />} />
          ))}
        <Route path="/store/mac" element={<Mac />} />
        <Route path="/store/ipad" element={<IPad />} />
        <Route path="/store/apple-watch" element={<AppleWatch />} />
        <Route path="/store/airpods" element={<AirPods />} />
        <Route path="/store/accessories" element={<Accessories />} />
        {macProducts.map((p) => (
          <Route key={p.id} path={p.detailPath} element={<ProductDetail product={p} />} />
        ))}
        {/* iPad, Apple Watch, AirPods and Accessories share the same product page as iPhone and Mac. */}
        {[...ipadProducts, ...watchProducts, ...airpodsProducts, ...accessoryProducts].map((p) => (
          <Route key={p.id} path={p.detailPath} element={<ProductDetail product={p} />} />
        ))}
        {/* Pre-owned stock is separate from the brand-new catalogue. Unknown slugs show "Page not found" from inside PreOwnedDetail. */}
        <Route path={PRE_OWNED_PATH} element={<PreOwnedCatalogue />} />
        <Route path={`${PRE_OWNED_PATH}/:slug`} element={<PreOwnedDetail />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/compare" element={<ComingSoon title="Compare" />} />
        <Route path="/about" element={<ComingSoon title="About" />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/store" element={<AllProducts />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        {/* The sign-up form links to these; the real legal text is not written yet, so they show the standard placeholder. */}
        <Route path="/terms" element={<ComingSoon title="Terms & Conditions" />} />
        <Route path="/privacy" element={<ComingSoon title="Privacy Policy" />} />
        {/* While the catalogue is still loading a product address may not be registered yet, so do not flash "not found". */}
        <Route path="*" element={status === 'loading' ? <main className="cat-page" aria-busy="true" /> : <ComingSoon title="Page not found" />} />
      </Route>
    </Routes>
  )
}
