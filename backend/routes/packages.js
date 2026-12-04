import { Router } from 'express';
import { TrekPackage } from '../db.js';
import PDFDocument from 'pdfkit';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const packages = await TrekPackage.find({ status: 'active' }).sort({ sort_order: 1, created_at: 1, name: 1 });
    return res.json(packages.map((p) => p.toJSON()));
  } catch (error) {
    return next(error);
  }
});

router.get('/:slug/itinerary.pdf', async (req, res, next) => {
  try {
    const trek = await TrekPackage.findOne({ slug: String(req.params.slug).toLowerCase(), status: 'active' }).select('name itinerary').lean();
    if (!trek) return res.status(404).json({ message: 'Trek package was not found.' });
    const pdf = new PDFDocument({ margin: 48, size: 'A4' });
    res.type('application/pdf').set({ 'Content-Disposition': `attachment; filename="${String(trek.name).replace(/[^a-z0-9-]/gi, '-').toLowerCase()}-itinerary.pdf"`, 'Cache-Control': 'public, max-age=3600' });
    pdf.pipe(res); pdf.fontSize(22).text(trek.name); pdf.moveDown().fontSize(12).fillColor('#166534').text('Day-by-day itinerary'); pdf.moveDown();
    for (const day of trek.itinerary || []) {
      pdf.fillColor('#111827').fontSize(15).text(`Day ${day.day}: ${day.title}`);
      pdf.fillColor('#374151').fontSize(10).text(day.description || '');
      const details = [day.altitude_m != null ? `${day.altitude_m.toLocaleString()} m` : '', day.walking_hours != null ? `${day.walking_hours} walking hours` : '', day.accommodation || '', ...(day.meals || [])].filter(Boolean).join(' · ');
      if (details) pdf.moveDown(0.3).fontSize(9).text(details);
      pdf.moveDown();
    }
    pdf.end();
  } catch (error) { return next(error); }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const packageRecord = await TrekPackage.findOne({
      slug: String(req.params.slug).toLowerCase(),
      status: 'active',
    });
    if (!packageRecord) return res.status(404).json({ message: 'Trek package was not found.' });
    return res.json(packageRecord.toJSON());
  } catch (error) {
    return next(error);
  }
});

export default router;
