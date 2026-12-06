// src/App.jsx
import React, { Suspense, useLayoutEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollProgress from './components/ScrollProgress';
import WhatsAppButton from './components/WhatsAppButton';
import AssistantChat from './components/AssistantChat';
import RequireAdmin from './components/admin/RequireAdmin';
import RequireCustomer from './components/common/RequireCustomer';

const Home = React.lazy(() => import('./pages/Home'));
const About = React.lazy(() => import('./pages/About'));
const Packages = React.lazy(() => import('./pages/Packages'));
const TrekDetail = React.lazy(() => import('./pages/TrekDetail'));
const Planner = React.lazy(() => import('./pages/Planner'));
const CustomTrek = React.lazy(() => import('./pages/CustomTrek'));
const ShareReview = React.lazy(() => import('./pages/ShareReview'));
const Contact = React.lazy(() => import('./pages/Contact'));
const Gallery = React.lazy(() => import('./pages/Gallery'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'));
const NotFound = React.lazy(() => import('./pages/NotFound'));
const Login = React.lazy(() => import('./pages/Login'));
const Signup = React.lazy(() => import('./pages/Signup'));
const PaymentResult = React.lazy(() => import('./pages/PaymentResult'));
const BookingStatus = React.lazy(() => import('./pages/BookingStatus'));
const CustomerLogin = React.lazy(() => import('./pages/CustomerLogin'));
const CustomerAccount = React.lazy(() => import('./pages/CustomerAccount'));
const VerifyEmail = React.lazy(() => import('./pages/VerifyEmail'));
const ForgotPassword = React.lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = React.lazy(() => import('./pages/ResetPassword'));
const Blog = React.lazy(() => import('./pages/Blog'));
const BlogPost = React.lazy(() => import('./pages/BlogPost'));
const Safety = React.lazy(() => import('./pages/Safety'));
const OfflineTrip = React.lazy(() => import('./pages/OfflineTrip'));
const Legal = React.lazy(() => import('./pages/Legal'));



const PageWrapper = ({ children }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0.7, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.14, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
};

const LoadingSpinner = () => (
  <div aria-label="Loading page" role="status" className="flex flex-grow min-h-[70vh] items-center justify-center bg-[#faf9f6]">
    <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-900/20 border-t-emerald-800" aria-hidden="true" />
    <span className="sr-only">Loading page…</span>
  </div>
);

export default function App() {
  const location = useLocation();
  const isDashboardRoute = location.pathname === '/admin' || location.pathname === '/account';

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col font-sans">
      <a className="skip-link" href="#main-content">Skip to content</a>
      {!isDashboardRoute && <ScrollProgress />}
      {!isDashboardRoute && <Navbar />}

      <main id="main-content" tabIndex={-1} className="flex-grow flex flex-col min-h-[70vh] outline-none">
        <Suspense fallback={<LoadingSpinner />}>
          <Routes>
              <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
              <Route path="/about" element={<PageWrapper><About /></PageWrapper>} />
              <Route path="/packages" element={<PageWrapper><Packages /></PageWrapper>} />
              <Route path="/packages/:id" element={<PageWrapper><TrekDetail /></PageWrapper>} />
              <Route path="/planner" element={<PageWrapper><Planner /></PageWrapper>} />
              <Route path="/custom-trek" element={<PageWrapper><CustomTrek /></PageWrapper>} />
              <Route path="/review/:trekSlug" element={<PageWrapper><ShareReview /></PageWrapper>} />
              <Route path="/gallery" element={<PageWrapper><Gallery /></PageWrapper>} />
              <Route path="/blog" element={<PageWrapper><Blog /></PageWrapper>} />
              <Route path="/blog/:slug" element={<PageWrapper><BlogPost /></PageWrapper>} />
              <Route path="/safety" element={<PageWrapper><Safety /></PageWrapper>} />
              <Route path="/offline-trip" element={<PageWrapper><OfflineTrip /></PageWrapper>} />
              <Route path="/contact" element={<PageWrapper><Contact /></PageWrapper>} />
              <Route path="/privacy" element={<PageWrapper><Legal /></PageWrapper>} />
              <Route path="/terms" element={<PageWrapper><Legal /></PageWrapper>} />
              <Route path="/cancellation-policy" element={<PageWrapper><Legal /></PageWrapper>} />
              <Route path="/login" element={<PageWrapper><Login /></PageWrapper>} />
              <Route path="/signup" element={<PageWrapper><Signup /></PageWrapper>} />
              <Route path="/customer-login" element={<PageWrapper><CustomerLogin /></PageWrapper>} />
              <Route path="/verify-email" element={<PageWrapper><VerifyEmail /></PageWrapper>} />
              <Route path="/forgot-password" element={<PageWrapper><ForgotPassword /></PageWrapper>} />
              <Route path="/reset-password" element={<PageWrapper><ResetPassword /></PageWrapper>} />
              <Route path="/account" element={<RequireCustomer><PageWrapper><CustomerAccount /></PageWrapper></RequireCustomer>} />
              <Route path="/payment-result" element={<PageWrapper><PaymentResult /></PageWrapper>} />
              <Route path="/booking-status" element={<PageWrapper><BookingStatus /></PageWrapper>} />
              <Route path="/admin" element={<RequireAdmin><PageWrapper><AdminDashboard /></PageWrapper></RequireAdmin>} />
              <Route path="*" element={<PageWrapper><NotFound /></PageWrapper>} />
          </Routes>
        </Suspense>
      </main>

      {!isDashboardRoute && <Footer />}
      {!isDashboardRoute && <WhatsAppButton />}
      {!isDashboardRoute && <AssistantChat />}
    </div>
  );
}
