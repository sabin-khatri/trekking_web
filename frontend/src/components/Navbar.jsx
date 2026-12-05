import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { COMPANY } from '../config/company';
import { IMAGES } from '../config/images';
import { useWishlist } from './WishlistContext';
import { getCustomerSession } from '../services/customerAuth';
import { treks } from '../data/treks';
import { FaHeart, FaRegHeart, FaTrashAlt, FaTimes } from 'react-icons/fa';
import { useCurrency } from './currency';
import { RandomLetterSwap } from './ui/RandomLetterSwap';

const INK = '#16212C';
const PARCHMENT = '#F4EFE3';
const PARCHMENT_DEEP = '#EAE1CB';
const JUNIPER = '#4B6350';
const SAFFRON = '#D99A3D';
const CLAY = '#9C4A32';

const FONT_DISPLAY = "'Fraunces', 'Georgia', serif";
const FONT_BODY = "'Public Sans', 'Inter', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const PRIMARY_NAV = [
  { name: 'Home', path: '/' },
  { name: 'Packages', path: '/packages' },
  { name: 'Gallery', path: '/gallery' },
  { name: 'About', path: '/about' },
];

const PLAN_NAV = [
  { name: 'Trek Planner', path: '/planner', desc: 'Quiz, budget calculator & packing list' },
  { name: 'Custom Trek', path: '/custom-trek', desc: 'Request a tailored itinerary' },
  { name: 'Track Booking', path: '/booking-status', desc: 'Check booking & payment status' },
  { name: 'Guides', path: '/blog', desc: 'Trail stories & preparation tips' },
  { name: 'Safety', path: '/safety', desc: 'Trail notices & rescue contacts' },
];

export default function Navbar() {
  const location = useLocation();
  const [mobileMenuPath, setMobileMenuPath] = useState(null);
  const [planMenuPath, setPlanMenuPath] = useState(null);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const planMenuRef = useRef(null);

  const isMobileOpen = mobileMenuPath === location.pathname;
  const isPlanOpen = planMenuPath === location.pathname;
  const setIsMobileOpen = (valueOrUpdater) => {
    setMobileMenuPath((prev) => {
      const currentOpen = prev === location.pathname;
      const nextOpen = typeof valueOrUpdater === 'function' ? valueOrUpdater(currentOpen) : valueOrUpdater;
      return nextOpen ? location.pathname : null;
    });
  };
  const setIsPlanOpen = (valueOrUpdater) => {
    setPlanMenuPath((prev) => {
      const currentOpen = prev === location.pathname;
      const nextOpen = typeof valueOrUpdater === 'function' ? valueOrUpdater(currentOpen) : valueOrUpdater;
      return nextOpen ? location.pathname : null;
    });
  };

  const { wishlist, toggleWishlist, clearWishlist } = useWishlist();
  const { currency, rates, setCurrency, formatNpr } = useCurrency();

  const hasDarkHero =
    ['/', '/about', '/packages', '/planner', '/gallery', '/contact'].includes(location.pathname) ||
    location.pathname.startsWith('/packages/');
  const showSolidBackground = hasScrolled || !hasDarkHero || isMobileOpen;
  const isPlanActive = PLAN_NAV.some(
    (item) => location.pathname === item.path || (item.path === '/blog' && location.pathname.startsWith('/blog/'))
  );

  useEffect(() => {
    const handleScroll = () => setHasScrolled(window.scrollY > 30);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (isWishlistOpen || isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isWishlistOpen, isMobileOpen]);

  useEffect(() => {
    let active = true;
    getCustomerSession().then((session) => {
      if (active) setCustomerSignedIn(Boolean(session));
    });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuPath(null);
        setPlanMenuPath(null);
        setIsWishlistOpen(false);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (planMenuRef.current && !planMenuRef.current.contains(event.target)) {
        setPlanMenuPath(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const closeOnDesktop = () => {
      if (window.innerWidth >= 1024) setMobileMenuPath(null);
    };
    window.addEventListener('resize', closeOnDesktop);
    return () => window.removeEventListener('resize', closeOnDesktop);
  }, []);

  const isPathActive = (path) =>
    path === '/packages'
      ? location.pathname === '/packages' || location.pathname.startsWith('/packages/')
      : location.pathname === path;

  return (
    <>
      <nav
        aria-label="Main navigation"
        style={{
          backgroundColor: showSolidBackground ? `${INK}F5` : 'transparent',
          backdropFilter: showSolidBackground ? 'blur(12px)' : 'none',
          boxShadow: showSolidBackground ? '0 4px 24px rgba(22,33,44,0.28)' : 'none',
          fontFamily: FONT_BODY,
        }}
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-out ${
          hasScrolled || isMobileOpen ? 'py-2' : 'py-2.5 sm:py-3.5'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between gap-3">
            {/* Brand */}
            <Link
              to="/"
              onClick={() => setIsMobileOpen(false)}
              className="group flex min-w-0 flex-1 items-center gap-2.5 lg:flex-none"
            >
              <img
                src={IMAGES.logo}
                alt={`${COMPANY.name} Logo`}
                className="h-9 w-9 shrink-0 rounded-lg transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3 sm:h-10 sm:w-10"
              />
              <div className="min-w-0">
                <span
                  style={{ fontFamily: FONT_DISPLAY, color: PARCHMENT }}
                  className="block truncate text-lg italic font-normal tracking-tight sm:text-2xl lg:text-[22px] xl:text-2xl"
                >
                  {COMPANY.shortName}
                </span>
                <p
                  style={{ fontFamily: FONT_MONO, color: SAFFRON }}
                  className="hidden sm:block truncate text-[9px] -mt-0.5 tracking-[3px] font-medium"
                >
                  {COMPANY.tagline}
                </p>
              </div>
            </Link>

            {/* Desktop Nav (lg: 1024px+) */}
            <div className="hidden lg:flex items-center gap-5 xl:gap-7">
              <div className="flex items-center gap-4 xl:gap-6">
                {PRIMARY_NAV.slice(0, 2).map((item) => {
                  const active = isPathActive(item.path);
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      style={{
                        fontFamily: FONT_MONO,
                        color: active ? SAFFRON : `${PARCHMENT}D9`,
                      }}
                      aria-current={active ? 'page' : undefined}
                      className="relative whitespace-nowrap rounded-md py-1 text-xs uppercase tracking-widest transition-colors hover:text-white focus-visible:outline-none"
                    >
                      <RandomLetterSwap
                        label={item.name}
                        staggerDuration={0.025}
                        transition={{ duration: 0.6, type: 'spring' }}
                      />
                      {active && (
                        <motion.span
                          layoutId="nav-underline"
                          style={{ backgroundColor: SAFFRON }}
                          className="absolute -bottom-0.5 left-0 h-[2px] w-full rounded-full"
                        />
                      )}
                    </Link>
                  );
                })}

                {/* Plan & Guides Dropdown */}
                <div
                  ref={planMenuRef}
                  className="relative"
                  onMouseEnter={() => setIsPlanOpen(true)}
                  onMouseLeave={() => setIsPlanOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setIsPlanOpen((prev) => !prev)}
                    aria-expanded={isPlanOpen}
                    aria-haspopup="menu"
                    style={{
                      fontFamily: FONT_MONO,
                      color: isPlanActive || isPlanOpen ? SAFFRON : `${PARCHMENT}D9`,
                    }}
                    className="relative inline-flex items-center gap-1 whitespace-nowrap rounded-md py-1 text-xs uppercase tracking-widest transition-colors hover:text-white focus-visible:outline-none cursor-pointer"
                  >
                    <RandomLetterSwap
                      label="Plan & Guides"
                      hovered={isPlanOpen}
                      staggerDuration={0.025}
                      transition={{ duration: 0.6, type: 'spring' }}
                    />
                    <ChevronDown
                      size={14}
                      className={`transition-transform duration-200 ${isPlanOpen ? 'rotate-180' : ''}`}
                    />
                    {isPlanActive && (
                      <motion.span
                        layoutId="nav-underline"
                        style={{ backgroundColor: SAFFRON }}
                        className="absolute -bottom-0.5 left-0 h-[2px] w-full rounded-full"
                      />
                    )}
                  </button>

                  <AnimatePresence>
                    {isPlanOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        role="menu"
                        style={{
                          backgroundColor: INK,
                          borderColor: `${SAFFRON}33`,
                        }}
                        className="absolute left-0 top-full mt-2 w-72 rounded-2xl border p-2 shadow-2xl"
                      >
                        {PLAN_NAV.map((item) => {
                          const active =
                            location.pathname === item.path ||
                            (item.path === '/blog' && location.pathname.startsWith('/blog/'));
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              role="menuitem"
                              onClick={() => setIsPlanOpen(false)}
                              style={{
                                backgroundColor: active ? `${SAFFRON}1A` : 'transparent',
                              }}
                              className="block rounded-xl px-3.5 py-2.5 transition-colors hover:bg-white/10"
                            >
                              <span
                                style={{
                                  fontFamily: FONT_MONO,
                                  color: active ? SAFFRON : PARCHMENT,
                                }}
                                className="block text-xs font-semibold uppercase tracking-wider"
                              >
                                {item.name}
                              </span>
                              <span className="mt-0.5 block text-xs text-slate-400">
                                {item.desc}
                              </span>
                            </Link>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {PRIMARY_NAV.slice(2).map((item) => {
                  const active = isPathActive(item.path);
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      style={{
                        fontFamily: FONT_MONO,
                        color: active ? SAFFRON : `${PARCHMENT}D9`,
                      }}
                      aria-current={active ? 'page' : undefined}
                      className="relative whitespace-nowrap rounded-md py-1 text-xs uppercase tracking-widest transition-colors hover:text-white focus-visible:outline-none"
                    >
                      <RandomLetterSwap
                        label={item.name}
                        staggerDuration={0.025}
                        transition={{ duration: 0.6, type: 'spring' }}
                      />
                      {active && (
                        <motion.span
                          layoutId="nav-underline"
                          style={{ backgroundColor: SAFFRON }}
                          className="absolute -bottom-0.5 left-0 h-[2px] w-full rounded-full"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>

              {/* Right Utility Cluster */}
              <div className="flex items-center gap-2.5 xl:gap-3 pl-2 border-l border-white/15">
                <label className="sr-only" htmlFor="site-currency">
                  Display currency
                </label>
                <select
                  id="site-currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="rounded-lg border border-white/25 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="NPR">NPR</option>
                  <option value="USD" disabled={!rates.USD}>
                    USD
                  </option>
                  <option value="EUR" disabled={!rates.EUR}>
                    EUR
                  </option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileOpen(false);
                    setIsWishlistOpen(true);
                  }}
                  style={{ color: PARCHMENT }}
                  className="relative grid h-9 w-9 place-items-center rounded-lg transition-transform hover:scale-105 hover:bg-white/10 active:scale-95 focus-visible:outline-none cursor-pointer"
                  aria-label="Wishlist"
                >
                  <FaHeart style={wishlist.length > 0 ? { color: CLAY } : {}} size={17} />
                  {wishlist.length > 0 && (
                    <span
                      style={{ fontFamily: FONT_MONO, backgroundColor: SAFFRON, color: INK }}
                      className="absolute -top-1 -right-1 text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full shadow-md"
                    >
                      {wishlist.length}
                    </span>
                  )}
                </button>

                <Link
                  to={customerSignedIn ? '/account' : '/customer-login'}
                  style={{ color: PARCHMENT, border: `1px solid ${PARCHMENT}44` }}
                  className="px-4 py-2 rounded-full font-semibold text-xs tracking-wide whitespace-nowrap hover:bg-white/10 active:scale-95 focus-visible:outline-none transition-all duration-200"
                >
                  {customerSignedIn ? 'My Account' : 'Sign In'}
                </Link>

                <Link
                  to="/contact"
                  style={{ backgroundColor: SAFFRON, color: INK }}
                  className="px-4 xl:px-5 py-2 rounded-full font-semibold text-xs tracking-wide whitespace-nowrap shadow-lg hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none transition-all duration-200"
                >
                  Contact Us
                </Link>
              </div>
            </div>

            {/* Mobile Controls (<1024px) */}
            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setIsMobileOpen(false);
                  setIsWishlistOpen(true);
                }}
                style={{ color: PARCHMENT }}
                className="relative grid h-11 w-11 place-items-center rounded-xl transition-colors hover:bg-white/10 active:scale-95 focus-visible:outline-none"
                aria-label="Wishlist"
              >
                <FaHeart style={wishlist.length > 0 ? { color: CLAY } : {}} size={20} />
                {wishlist.length > 0 && (
                  <span
                    style={{ fontFamily: FONT_MONO, backgroundColor: SAFFRON, color: INK }}
                    className="absolute top-1 right-1 text-[9px] font-bold w-4 h-4 flex items-center justify-center rounded-full shadow-sm"
                  >
                    {wishlist.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setIsMobileOpen((prev) => !prev)}
                style={{ color: PARCHMENT }}
                className="relative grid h-11 w-11 place-items-center rounded-xl transition-colors hover:bg-white/10 focus-visible:outline-none"
                aria-label={isMobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={isMobileOpen}
                aria-controls="mobile-navigation"
                aria-haspopup="true"
                type="button"
              >
                <motion.span
                  animate={{ rotate: isMobileOpen ? 45 : 0, y: isMobileOpen ? 0 : -6 }}
                  transition={{ duration: 0.2 }}
                  className="absolute w-6 h-[2px] rounded-full bg-current"
                />
                <motion.span
                  animate={{ opacity: isMobileOpen ? 0 : 1 }}
                  transition={{ duration: 0.15 }}
                  className="absolute w-6 h-[2px] rounded-full bg-current"
                />
                <motion.span
                  animate={{ rotate: isMobileOpen ? -45 : 0, y: isMobileOpen ? 0 : 6 }}
                  transition={{ duration: 0.2 }}
                  className="absolute w-6 h-[2px] rounded-full bg-current"
                />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Navigation Drawer */}
        <AnimatePresence>
          {isMobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="lg:hidden overscroll-contain overflow-y-auto border-t"
              style={{
                backgroundColor: `${INK}FA`,
                borderTopColor: `${SAFFRON}28`,
                maxHeight: 'calc(100dvh - 4.5rem)',
              }}
              id="mobile-navigation"
              role="region"
              aria-label="Mobile navigation"
            >
              <div className="mx-auto max-w-2xl px-4 py-4 sm:px-6 sm:py-5 space-y-4">
                {/* Primary Routes */}
                <div>
                  <p
                    style={{ fontFamily: FONT_MONO, color: SAFFRON }}
                    className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em]"
                  >
                    Explore
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                    {PRIMARY_NAV.map((item) => {
                      const active = isPathActive(item.path);
                      return (
                        <Link
                          key={item.name}
                          to={item.path}
                          onClick={() => setIsMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          style={
                            active
                              ? { backgroundColor: `${SAFFRON}1F`, color: SAFFRON, borderColor: `${SAFFRON}44` }
                              : { backgroundColor: 'rgba(255,255,255,0.04)', color: PARCHMENT, borderColor: 'rgba(255,255,255,0.08)' }
                          }
                          className="flex min-h-11 items-center rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-colors active:scale-[0.98]"
                        >
                          {item.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Planning & Resources */}
                <div>
                  <p
                    style={{ fontFamily: FONT_MONO, color: SAFFRON }}
                    className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em]"
                  >
                    Plan & Resources
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {PLAN_NAV.map((item) => {
                      const active =
                        location.pathname === item.path ||
                        (item.path === '/blog' && location.pathname.startsWith('/blog/'));
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setIsMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          style={
                            active
                              ? { backgroundColor: `${SAFFRON}1F`, color: SAFFRON }
                              : { color: PARCHMENT }
                          }
                          className="flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-white/5 active:scale-[0.98]"
                        >
                          <span>{item.name}</span>
                          <span className="text-xs opacity-50">→</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Currency + Actions */}
                <div className="border-t border-white/10 pt-4 space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-white/5 px-3.5 py-2.5">
                    <label htmlFor="mobile-site-currency" className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Display currency
                    </label>
                    <select
                      id="mobile-site-currency"
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                      className="rounded-lg border border-white/25 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <option value="NPR">NPR</option>
                      <option value="USD" disabled={!rates.USD}>
                        USD
                      </option>
                      <option value="EUR" disabled={!rates.EUR}>
                        EUR
                      </option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Link
                      to={customerSignedIn ? '/account' : '/customer-login'}
                      onClick={() => setIsMobileOpen(false)}
                      style={{ backgroundColor: `${PARCHMENT}1A`, color: PARCHMENT }}
                      className="flex min-h-11 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-white/15"
                    >
                      {customerSignedIn ? 'My Account' : 'Sign In'}
                    </Link>

                    <Link
                      to="/contact"
                      onClick={() => setIsMobileOpen(false)}
                      style={{ backgroundColor: SAFFRON, color: INK }}
                      className="flex min-h-11 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg transition-all active:scale-[0.98]"
                    >
                      Contact Us
                    </Link>
                  </div>

                  {!customerSignedIn && (
                    <Link
                      to="/signup"
                      onClick={() => setIsMobileOpen(false)}
                      style={{ color: `${PARCHMENT}CC` }}
                      className="block py-1.5 text-center text-xs font-medium underline underline-offset-4 hover:text-white"
                    >
                      Create Customer Account
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Wishlist Slide-over Drawer (kept outside <nav> so backdrop-filter never traps fixed positioning) */}
      <AnimatePresence>
        {isWishlistOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsWishlistOpen(false)}
              style={{ backgroundColor: `${INK}99` }}
              className="fixed inset-0 z-[9998] backdrop-blur-sm"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              style={{ backgroundColor: PARCHMENT, fontFamily: FONT_BODY, color: INK }}
              className="fixed right-0 top-0 h-full z-[9999] shadow-2xl flex flex-col w-full sm:w-96 sm:max-w-md"
              role="dialog"
              aria-modal="true"
              aria-label="My Saved Treks"
            >
              <div
                style={{ backgroundColor: PARCHMENT_DEEP, borderBottom: `1px dashed ${JUNIPER}44` }}
                className="p-4 sm:p-6 flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <FaHeart style={{ color: CLAY }} className="text-xl" />
                  <h2 style={{ fontFamily: FONT_DISPLAY, color: INK }} className="text-xl italic">
                    My Saved Treks
                  </h2>
                  <span
                    style={{ fontFamily: FONT_MONO, backgroundColor: `${CLAY}14`, color: CLAY }}
                    className="text-xs px-2.5 py-0.5 rounded-full font-semibold"
                  >
                    {wishlist.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWishlistOpen(false)}
                  style={{ color: '#5B6660' }}
                  className="grid h-11 w-11 place-items-center rounded-lg hover:opacity-70 transition-all cursor-pointer"
                  aria-label="Close Wishlist"
                >
                  <FaTimes className="text-lg" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {wishlist.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4">
                    <div
                      style={{ backgroundColor: `${CLAY}12`, color: CLAY }}
                      className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                    >
                      <FaRegHeart className="text-3xl animate-pulse" />
                    </div>
                    <h3 style={{ fontFamily: FONT_DISPLAY, color: INK }} className="text-lg italic">
                      Your wishlist is empty
                    </h3>
                    <p className="text-sm mt-2 max-w-[240px] mx-auto" style={{ color: '#5B6660' }}>
                      Explore our trekking packages and tap the heart icon to save them for later!
                    </p>
                    <Link
                      to="/packages"
                      onClick={() => setIsWishlistOpen(false)}
                      style={{ backgroundColor: INK, color: SAFFRON }}
                      className="mt-6 px-6 py-2.5 rounded-lg font-semibold text-sm hover:scale-[1.02] active:scale-[0.98] transition-all shadow-md"
                    >
                      Browse Packages
                    </Link>
                  </div>
                ) : (
                  wishlist.map((trekId) => {
                    const trek = treks.find((t) => t.id === trekId);
                    if (!trek) return null;
                    return (
                      <div
                        key={trek.id}
                        style={{ backgroundColor: PARCHMENT_DEEP, border: `1px solid ${JUNIPER}22` }}
                        className="flex gap-4 p-3 rounded-xl hover:shadow-md transition-all group"
                      >
                        <div
                          style={{ backgroundColor: PARCHMENT, border: `1px solid ${JUNIPER}22` }}
                          className="w-20 h-20 rounded-lg overflow-hidden shrink-0 relative"
                        >
                          <img
                            src={trek.image}
                            alt={trek.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <Link
                              to={`/packages/${trek.id}`}
                              onClick={() => setIsWishlistOpen(false)}
                              style={{ fontFamily: FONT_DISPLAY, color: INK }}
                              className="italic text-base line-clamp-1 block hover:opacity-70"
                            >
                              {trek.name}
                            </Link>
                            <span style={{ fontFamily: FONT_MONO, color: '#5B6660' }} className="text-xs">
                              {trek.location}
                            </span>
                          </div>
                          <div className="flex justify-between items-end mt-2">
                            <span style={{ fontFamily: FONT_MONO, color: CLAY }} className="font-bold text-sm">
                              {formatNpr(trek.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleWishlist(trek.id)}
                              style={{ color: '#8A8272' }}
                              className="p-1.5 rounded-lg hover:opacity-70 transition-all cursor-pointer"
                              title="Remove from Saved"
                              aria-label={`Remove ${trek.name} from wishlist`}
                            >
                              <FaTrashAlt className="text-xs" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {wishlist.length > 0 && (
                <div
                  style={{ backgroundColor: PARCHMENT_DEEP, borderTop: `1px dashed ${JUNIPER}44` }}
                  className="p-4 sm:p-6 space-y-3"
                >
                  <div className="flex justify-between text-sm" style={{ color: '#5B6660' }}>
                    <span>Saved treks</span>
                    <span style={{ fontFamily: FONT_MONO, color: INK }} className="font-semibold">
                      {wishlist.length} Items
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={clearWishlist}
                      style={{ backgroundColor: PARCHMENT, borderColor: `${JUNIPER}44`, color: '#5B6660' }}
                      className="flex-1 py-3 border rounded-lg text-sm font-semibold active:scale-95 transition-all cursor-pointer"
                    >
                      Clear All
                    </button>
                    <Link
                      to="/packages"
                      onClick={() => setIsWishlistOpen(false)}
                      style={{ backgroundColor: INK, color: SAFFRON }}
                      className="flex-1 py-3 rounded-lg text-sm font-semibold text-center hover:scale-[1.02] active:scale-95 transition-all shadow-md"
                    >
                      View Packages
                    </Link>
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
