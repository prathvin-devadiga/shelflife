import { Router } from 'express';
import { DonationPartner } from '../models/DonationPartner.js';
import { Donation } from '../models/Donation.js';

const router = Router();

// POST /api/donations/partners — register a food bank / shelter / kitchen
router.post('/partners', async (req, res) => {
  const partner = await DonationPartner.create(req.body);
  res.status(201).json(partner);
});

// GET /api/donations/partners — list partners (optionally near a point)
router.get('/partners', async (req, res) => {
  const { lng, lat } = req.query;
  const filter = { active: true };
  if (lng && lat) {
    filter.location = {
      $near: { $geometry: { type: 'Point', coordinates: [+lng, +lat] }, $maxDistance: 20_000 },
    };
  }
  res.json(await DonationPartner.find(filter));
});

// GET /api/donations — routing history (partner view)
router.get('/', async (req, res) => {
  const filter = req.query.partnerId ? { partnerId: req.query.partnerId } : {};
  res.json(await Donation.find(filter).populate('partnerId', 'name type').sort({ routedAt: -1 }));
});

export default router;
