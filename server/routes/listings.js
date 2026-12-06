import { Router } from 'express';
import { Listing } from '../models/Listing.js';
import { decayPrice } from '../services/pricing.js';

const router = Router();

// GET /api/listings — active listings, optionally near a point
router.get('/', async (req, res) => {
  const { lng, lat, maxKm, category } = req.query;
  const filter = { status: 'active', expireAt: { $gt: new Date() } };
  if (category) filter.category = category;
  if (lng && lat) {
    filter.location = {
      $near: {
        $geometry: { type: 'Point', coordinates: [+lng, +lat] },
        $maxDistance: (+maxKm || 10) * 1000,
      },
    };
  }
  const listings = await Listing.find(filter).sort({ expireAt: 1 }).limit(100);
  res.json(listings);
});

// POST /api/listings — store posts near-expiry stock
router.post('/', async (req, res) => {
  const { storeId, storeName, title, category, quantity, originalPrice, expiresInHours, lng, lat } = req.body;
  if (!storeId || !title || !quantity || !originalPrice || !expiresInHours) {
    return res.status(400).json({ error: 'missing required fields' });
  }
  const expireAt = new Date(Date.now() + expiresInHours * 3_600_000);
  const { price } = decayPrice({ originalPrice, expireAt });
  const listing = await Listing.create({
    storeId, storeName, title, category, quantity,
    originalPrice, currentPrice: price, expireAt,
    location: { type: 'Point', coordinates: [lng ?? 0, lat ?? 0] },
  });
  res.status(201).json(listing);
});

// GET /api/listings/:id
router.get('/:id', async (req, res) => {
  const listing = await Listing.findById(req.params.id);
  if (!listing) return res.status(404).json({ error: 'not found' });
  res.json(listing);
});

export default router;
