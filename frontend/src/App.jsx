import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { CMSProvider } from './context/CMSContext';
import { CurrencyProvider } from './context/CurrencyContext';
import Toast from './components/common/Toast';
import VisitorLeadCapture from './components/common/VisitorLeadCapture';
import ScrollToTop from './components/common/ScrollToTop';

import HomePage from './pages/HomePage';
import SearchPage from './pages/SearchPage';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import WishlistPage from './pages/WishlistPage';
import CheckoutPage from './pages/CheckoutPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import HowItWorksPage from './pages/HowItWorksPage';
import BuyerDashboard from './pages/BuyerDashboard';
import SellerDashboard from './pages/SellerDashboard';
import AdminDashboard from './pages/AdminDashboard';

function getDashboardForRole(role) {
  const r = (role || 'buyer').trim().toLowerCase();
  if (r === 'admin') return '/admin-dashboard';
  if (r === 'seller') return '/seller-dashboard';
  return '/buyer-dashboard';
}

function RoleProtectedRoute({ allowedRoles, children }) {
  const { currentUser } = useAuth();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  const role = (currentUser.role || 'buyer').trim().toLowerCase();
  const normalizedRole = role === 'retailer' ? 'buyer' : role;
  if (!allowedRoles.includes(normalizedRole)) {
    return <Navigate to={getDashboardForRole(normalizedRole)} replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <CurrencyProvider>
          <CartProvider>
            <WishlistProvider>
              <CMSProvider>
                <Toast />
                <VisitorLeadCapture />
                <Routes>
                {/* Public Storefront */}
                <Route path="/" element={<HomePage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/product/:id" element={<ProductPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />

                {/* Authentication */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Role Dashboards */}
                <Route
                  path="/buyer-dashboard"
                  element={
                    <RoleProtectedRoute allowedRoles={['buyer']}>
                      <BuyerDashboard />
                    </RoleProtectedRoute>
                  }
                />
                <Route
                  path="/seller-dashboard"
                  element={
                    <RoleProtectedRoute allowedRoles={['seller']}>
                      <SellerDashboard />
                    </RoleProtectedRoute>
                  }
                />
                <Route
                  path="/admin-dashboard"
                  element={
                    <RoleProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </RoleProtectedRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </CMSProvider>
          </WishlistProvider>
        </CartProvider>
      </CurrencyProvider>
    </AuthProvider>
  </BrowserRouter>
  );
}
