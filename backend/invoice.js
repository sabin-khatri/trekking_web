import PDFDocument from 'pdfkit';

export function generateBookingInvoice(booking) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 54, info: { Title: `Apex Himalaya Treks receipt ${booking.booking_reference}`, Author: 'Apex Himalaya Treks' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.fontSize(20).fillColor('#064e3b').text('Apex Himalaya Treks', { continued: false });
    doc.moveDown(0.4).fontSize(10).fillColor('#475569').text('PAYMENT RECEIPT / INVOICE');
    doc.moveDown(1).fontSize(12).fillColor('#0f172a');
    doc.text(`Booking reference: ${booking.booking_reference}`);
    doc.text(`Issued: ${new Date().toISOString().slice(0, 10)}`);
    doc.text(`Customer: ${booking.customer_name}`);
    doc.text(`Email: ${booking.customer_email}`);
    doc.moveDown().fontSize(15).fillColor('#064e3b').text(booking.trek_name);
    doc.moveDown(0.3).fontSize(11).fillColor('#334155');
    doc.text(`Departure: ${booking.start_date}`);
    doc.text(`Travelers: ${booking.travelers}`);
    doc.text(`Status: ${booking.status}`);
    doc.moveDown();
    doc.fontSize(12).fillColor('#0f172a').text('Price breakdown');
    doc.moveDown(0.3).fontSize(10).fillColor('#334155');
    if (Number.isFinite(booking.base_total)) doc.text(`Trek subtotal: NPR ${Number(booking.base_total).toLocaleString('en')}`);
    for (const discount of booking.discounts || []) doc.text(`${discount.label || discount.code || 'Discount'}: - NPR ${Number(discount.amount || 0).toLocaleString('en')}`);
    for (const addon of booking.addon_details || []) doc.text(`${addon.name} × ${addon.quantity}: NPR ${Number(addon.total || 0).toLocaleString('en')}`);
    if (Number.isFinite(booking.addons_total)) doc.text(`Add-ons total: NPR ${Number(booking.addons_total).toLocaleString('en')}`);
    doc.moveDown(0.6);
    doc.fontSize(11).fillColor('#0f172a').text(`Booking total (NPR): ${Number(booking.grand_total).toLocaleString('en')}`);
    doc.text(`Paid (NPR): ${Number(booking.paid_amount || 0).toLocaleString('en')}`);
    doc.text(`Balance (NPR): ${Math.max(0, booking.grand_total - Number(booking.paid_amount || 0)).toLocaleString('en')}`);
    for (const refund of booking.refund_records || []) doc.text(`Refund recorded (${refund.currency || 'NPR'}): ${Number(refund.amount || 0).toLocaleString('en')} · ${refund.status || 'recorded'}`);
    doc.moveDown(2).fontSize(9).fillColor('#64748b').text('This receipt reflects payments recorded by Apex Himalaya Treks. Provider fees or bank settlement timing may differ. Contact info@apexhimalayatreks.com for corrections.', { width: 480 });
    doc.end();
  });
}
