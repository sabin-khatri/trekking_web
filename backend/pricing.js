const LEGACY_ADDONS = {
  porter: { key: 'porter', name: 'Personal Porter Service', price: 15000, billing: 'flat' },
  room: { key: 'room', name: 'Private Room Upgrade', price: 8000, billing: 'per_person' },
  acclimatization: { key: 'acclimatization', name: 'Extra Acclimatization Day', price: 10000, billing: 'flat' },
  gear: { key: 'gear', name: 'Premium Gear Rental', price: 5000, billing: 'per_person' },
};

export function calculateBookingPrice({ trekPrice, travelers, addons = [], paymentMethod = 'deposit' }) {
  return calculateQuote({ trekPrice, travelers, addons, addonCatalog: Object.values(LEGACY_ADDONS), paymentMethod });
}

export function calculateQuote({ trekPrice, travelers, addons = [], addonCatalog = [], promo, startDate, seasonalMonths = [], seasonalDiscountPercent = 0, now = new Date() }) {
  const people = Number(travelers);
  const price = Number(trekPrice);
  if (!Number.isInteger(price) || price < 0) throw new Error('Selected trek is unavailable.');
  if (!Number.isInteger(people) || people < 1 || people > 20) throw new Error('Traveler count is invalid.');
  if (!Array.isArray(addons) || addons.length > 12 || addons.some((key) => typeof key !== 'string')) throw new Error('Selected add-ons are invalid.');

  const uniqueKeys = [...new Set(addons)];
  const catalog = new Map(addonCatalog.map((item) => [item.key, item]));
  const selected = uniqueKeys.map((key) => catalog.get(key) || LEGACY_ADDONS[key]);
  if (selected.some((addon) => !addon || addon.active === false)) throw new Error('Selected add-ons are unavailable.');

  const baseTotal = price * people;
  const discounts = [];
  if (people >= 4) discounts.push({ code: 'GROUP', label: 'Group discount', percent: people >= 6 ? 10 : 5, amount: 0 });
  const daysUntilDeparture = startDate ? (Date.parse(`${startDate}T00:00:00Z`) - now.getTime()) / 86400000 : -1;
  if (daysUntilDeparture >= 90) discounts.push({ code: 'EARLY_BIRD', label: 'Early-bird discount', percent: 5, amount: 0 });
  const month = startDate ? Number(startDate.slice(5, 7)) : 0;
  if (seasonalMonths.includes(month) && seasonalDiscountPercent > 0) discounts.push({ code: 'SEASONAL', label: 'Seasonal discount', percent: seasonalDiscountPercent, amount: 0 });

  let trekSubtotal = baseTotal;
  for (const discount of discounts) {
    discount.amount = Math.round(trekSubtotal * discount.percent / 100);
    trekSubtotal -= discount.amount;
  }

  if (promo) {
    const promoAmount = promo.type === 'percentage'
      ? Math.round(trekSubtotal * promo.value / 100)
      : Math.min(trekSubtotal, promo.value);
    discounts.push({ code: promo.code, label: 'Promo code', amount: promoAmount });
    trekSubtotal -= promoAmount;
  }

  const addonDetails = selected.map((addon) => ({
    key: addon.key,
    name: addon.name,
    unit_price: Number(addon.price),
    billing: addon.billing || (addon.type === 'flat' ? 'flat' : 'per_person'),
    quantity: (addon.billing || (addon.type === 'flat' ? 'flat' : 'per_person')) === 'flat' ? 1 : people,
    total: Number(addon.price) * ((addon.billing || (addon.type === 'flat' ? 'flat' : 'per_person')) === 'flat' ? 1 : people),
  }));
  const addonsTotal = addonDetails.reduce((sum, item) => sum + item.total, 0);
  const grandTotal = trekSubtotal + addonsTotal;
  if (!Number.isSafeInteger(grandTotal)) throw new Error('The calculated total exceeds the supported amount.');
  return {
    grand_total: grandTotal,
    deposit_amount: Math.round(grandTotal * 0.2),
    base_total: baseTotal,
    addons_total: addonsTotal,
    addon_details: addonDetails,
    discounts,
    promo_code: promo?.code || '',
  };
}

export { LEGACY_ADDONS };
