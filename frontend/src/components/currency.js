import { createContext, useContext } from 'react';

export const CurrencyContext = createContext(null);
export function useCurrency() {
  return useContext(CurrencyContext) || { currency: 'NPR', rates: {}, setCurrency: () => {}, formatNpr: (amount) => `NPR ${Number(amount || 0).toLocaleString('en')}`, seasonal_discount_percent: 0, seasonal_months: [] };
}
