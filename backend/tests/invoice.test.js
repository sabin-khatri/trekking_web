import { describe, expect, it } from 'vitest';
import { generateBookingInvoice } from '../invoice.js';

describe('booking receipt generation', () => {
  it('renders a PDF receipt with current booking and payment totals', async () => {
    const file = await generateBookingInvoice({ booking_reference: 'ABCDEF0123456789AB', customer_name: 'Alex Trekker', customer_email: 'alex@example.com', trek_name: 'Everest Base Camp Trek', start_date: '2027-04-15', travelers: 2, status: 'confirmed', grand_total: 300000, paid_amount: 60000, refund_records: [] });
    expect(file.subarray(0, 4).toString()).toBe('%PDF');
    expect(file.length).toBeGreaterThan(700);
  });
});
