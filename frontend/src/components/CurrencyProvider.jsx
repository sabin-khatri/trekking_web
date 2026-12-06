import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/api';
import { CurrencyContext } from './currency';

export default function CurrencyProvider({ children }) {
  const [currency, setCurrencyState] = useState(() => ['NPR', 'USD', 'EUR'].includes(localStorage.getItem('apex-currency')) ? localStorage.getItem('apex-currency') : 'NPR');
  const [rates, setRates] = useState({ USD: 0, EUR: 0 });
  const [discountSettings, setDiscountSettings] = useState({ seasonal_discount_percent: 0, seasonal_months: [] });
  useEffect(() => { apiRequest('/currency').then((data) => { const nextRates = data.exchange_rates || {}; setRates(nextRates); setDiscountSettings({ seasonal_discount_percent: data.seasonal_discount_percent || 0, seasonal_months: data.seasonal_months || [] }); setCurrencyState((current) => { if (current !== 'NPR' && !(Number(nextRates[current]) > 0)) { localStorage.setItem('apex-currency', 'NPR'); return 'NPR'; } return current; }); }).catch(() => {}); }, []);
  const value = useMemo(() => {
    const setCurrency = (code) => { if (['NPR', 'USD', 'EUR'].includes(code)) { localStorage.setItem('apex-currency', code); setCurrencyState(code); } };
    const formatNpr = (amount, override = currency) => {
      const npr = Number(amount || 0);
      if (override === 'NPR') return `NPR ${Math.round(npr).toLocaleString('en')}`;
      const rate = Number(rates[override]);
      if (!rate) return `NPR ${Math.round(npr).toLocaleString('en')}`;
      return new Intl.NumberFormat('en', { style: 'currency', currency: override, maximumFractionDigits: 2 }).format(npr / rate);
    };
    return { currency, rates, ...discountSettings, setCurrency, formatNpr };
  }, [currency, rates, discountSettings]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}
