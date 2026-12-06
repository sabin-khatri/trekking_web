import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { MotionConfig } from 'motion/react';
import * as Sentry from '@sentry/react';
import App from './App.jsx';
import './index.css';
import { ToastProvider } from './components/ToastContext';
import { WishlistProvider } from './components/WishlistContext';
import CurrencyProvider from './components/CurrencyProvider';
import ErrorBoundary from './components/common/ErrorBoundary';

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    sendDefaultPii: false,
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <WishlistProvider>
              <CurrencyProvider>
                <BrowserRouter><App /></BrowserRouter>
              </CurrencyProvider>
            </WishlistProvider>
          </ToastProvider>
        </MotionConfig>
      </HelmetProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
