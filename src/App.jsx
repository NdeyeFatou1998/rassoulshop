/**
 * Composant App - Point d'entrée principal de l'application React
 * 
 * Gère le routing entre les pages avec React Router :
 * - /              → Page d'accueil (Home)
 * - /shop          → Boutique complète (Shop)
 * - /lookbook      → Galerie visuelle (Lookbook)
 * - /product/:id   → Fiche détail produit (ProductDetail)
 * - /cart          → Panier d'achat (Cart)
 * - /admin/login   → Connexion admin
 * - /admin/*       → Backoffice admin (dashboard, produits, lookbook, about, commandes, users, settings)
 * 
 * Layout global :
 * - AuthProvider enveloppe tout (état global auth admin)
 * - CartProvider enveloppe tout (état global panier)
 * - Navbar fixe en haut (desktop) avec glassmorphism
 * - FloatingCart : bouton panier flottant avec compteur
 * - MobileTabBar fixe en bas (mobile uniquement)
 * - Footer en bas de chaque page
 * - Scroll to top automatique à chaque changement de page
 */

import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useLayoutEffect } from "react";
import { scrollToTopNow } from "./utils/scroll";
import { CartProvider } from "./context/CartContext";
import { PromotionsProvider } from "./context/PromotionsContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import MobileTabBar from "./components/layout/MobileTabBar";
import FloatingCart from "./components/ui/FloatingCart";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import Lookbook from "./pages/Lookbook";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import CheckoutPayment from "./pages/CheckoutPayment";
import GiftBoxShop from "./pages/GiftBoxShop";
import GiftBoxDetail from "./pages/GiftBoxDetail";
import CoffretsShop from "./pages/CoffretsShop";

/* ---- Pages Admin ---- */
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminLookbook from "./pages/admin/AdminLookbook";
import AdminBanner from "./pages/admin/AdminBanner";
import AdminAbout from "./pages/admin/AdminAbout";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminSuivi from "./pages/admin/AdminSuivi";
import AdminCategories from "./pages/admin/AdminCategories";
import AdminGiftBoxes from "./pages/admin/AdminGiftBoxes";
import AdminVariants from "./pages/admin/AdminVariants";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminPromotions from "./pages/admin/AdminPromotions";
import AdminDelivery from "./pages/admin/AdminDelivery";
import AdminPointage from "./pages/admin/AdminPointage";
import AdminFinance from "./pages/admin/AdminFinance";

/**
 * AdminOnly - Dashboard et Finance : administrateurs seulement.
 * Les autres comptes sont renvoyés vers leur page de travail.
 */
function AdminOnly({ children }) {
  const { user } = useAuth();
  if (user?.role === "admin") return children;
  return <Navigate to={user?.role === "sub_admin" ? "/admin/pointage" : "/admin/orders"} replace />;
}

/**
 * ScrollToTop - Remet le scroll en haut à chaque navigation
 * Évite de rester au milieu de la page précédente
 */
function ScrollToTop() {
  const { pathname } = useLocation();
  /* Avant l'affichage : la nouvelle page ne doit jamais apparaître à l'ancienne position */
  useLayoutEffect(() => {
    scrollToTopNow();
  }, [pathname]);
  return null;
}

/**
 * AnimatedRoutes - Wrapper pour animer l'arrivée de chaque page (fade + léger slide-up)
 *
 * Animation CSS d'entrée uniquement : l'ancienne page est retirée tout de suite.
 * Avec AnimatePresence mode="wait", la nouvelle page attendait la fin de toutes les
 * animations de sortie de l'ancienne (1,5 s et plus sur mobile) et l'écran restait blanc.
 */
function AnimatedRoutes() {
  const location = useLocation();

  return (
    <div key={location.pathname} className="route-enter">
      <Routes location={location}>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/coffrets" element={<CoffretsShop />} />
        <Route path="/lookbook" element={<Lookbook />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/checkout/payment" element={<CheckoutPayment />} />
        <Route path="/checkout/payment/:ref" element={<CheckoutPayment />} />
        <Route path="/checkout/success" element={<CheckoutPayment />} />
        <Route path="/checkout/success/:ref" element={<CheckoutPayment />} />
        <Route path="/gift-boxes" element={<GiftBoxShop />} />
        <Route path="/gift-boxes/:id" element={<GiftBoxDetail />} />
      </Routes>
    </div>
  );
}

/**
 * PublicLayout — Layout du site public (Navbar, Footer, FloatingCart, MobileTabBar)
 * Séparé de l'admin qui a son propre layout
 */
function PublicLayout() {
  return (
    <>
      {/* Navigation principale desktop (glassmorphism) */}
      <Navbar />

      {/* Contenu principal avec transitions animées entre les pages */}
      <main className="site-premium min-h-screen pb-20 md:pb-0">
        <AnimatedRoutes />
      </main>

      {/* Pied de page premium */}
      <Footer />

      {/* Panier flottant avec compteur (visible quand articles > 0) */}
      <FloatingCart />

      {/* Navigation mobile fixe en bas (visible < 768px) */}
      <MobileTabBar />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PromotionsProvider>
        <CartProvider>
          <BrowserRouter>
            {/* Reset du scroll à chaque changement de route */}
            <ScrollToTop />

            <Routes>
              {/* ---- Routes Admin (layout séparé, pas de Navbar/Footer) ---- */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminOnly><AdminDashboard /></AdminOnly>} />
                <Route path="products" element={<AdminProducts />} />
                <Route path="lookbook" element={<AdminLookbook />} />
                <Route path="banner" element={<AdminBanner />} />
                <Route path="about" element={<AdminAbout />} />
                <Route path="orders" element={<AdminOrders />} />
                <Route path="pointage" element={<AdminPointage />} />
                <Route path="finance" element={<AdminOnly><AdminFinance /></AdminOnly>} />
                <Route path="transfers" element={<Navigate to="/admin/finance?tab=envois" replace />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="suivi" element={<AdminSuivi />} />
                <Route path="assistants" element={<Navigate to="/admin/users" replace />} />
                <Route path="categories" element={<AdminCategories />} />
                <Route path="gift-boxes" element={<AdminGiftBoxes />} />
                <Route path="variants" element={<AdminVariants />} />
                <Route path="delivery" element={<AdminDelivery />} />
                <Route path="promotions" element={<AdminPromotions />} />
                <Route path="settings" element={<AdminSettings />} />
              </Route>

              {/* ---- Routes publiques (avec Navbar, Footer, etc.) ---- */}
              <Route path="/*" element={<PublicLayout />} />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </PromotionsProvider>
    </AuthProvider>
  );
}
