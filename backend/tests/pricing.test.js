import { describe, expect, it } from 'vitest';
import { calculateQuote } from '../pricing.js';

const catalog = [
  { key: 'porter', name: 'Porter', price: 15000, billing: 'flat' },
  { key: 'insurance', name: 'Insurance', price: 2000, billing: 'per_person' },
];

describe('server booking quotes', () => {
  it('stacks group, early bird, seasonal and promo discounts on the trek subtotal', () => {
    const quote = calculateQuote({ trekPrice: 100000, travelers: 4, addons: [], addonCatalog: catalog, startDate: '2027-04-01', now: new Date('2026-12-01T00:00:00Z'), seasonalMonths: [4], seasonalDiscountPercent: 10, promo: { code: 'SAVE5', type: 'percentage', value: 5 } });
    expect(quote.base_total).toBe(400000);
    expect(quote.discounts.map(({ code }) => code)).toEqual(['GROUP', 'EARLY_BIRD', 'SEASONAL', 'SAVE5']);
    expect(quote.grand_total).toBe(308655);
    expect(quote.deposit_amount).toBe(61731);
  });

  it('deduplicates add-ons and calculates flat and per-person services', () => {
    const quote = calculateQuote({ trekPrice: 50000, travelers: 2, addons: ['porter', 'insurance', 'porter'], addonCatalog: catalog });
    expect(quote.addon_details).toHaveLength(2);
    expect(quote.addons_total).toBe(19000);
    expect(quote.grand_total).toBe(119000);
  });

  it('rejects invalid group sizes and unavailable add-ons', () => {
    expect(() => calculateQuote({ trekPrice: 100, travelers: 0 })).toThrow('Traveler count is invalid.');
    expect(() => calculateQuote({ trekPrice: 100, travelers: 1, addons: ['secret'] })).toThrow('Selected add-ons are unavailable.');
  });
});
