import { Router } from 'express';
import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { Reservation, generatePickupCode } from '../models/Reservation.js';
import { decayPrice } from '../services/pricing.js';

const router = Router();

// POST /api/reservations — instant atomic reservation with price lock
router.post('/', async (req, res) => {
  const { listingId, buyerId, buyerName, quantity } = req.body;
  if (!listingId || !buyerId || !buyerName || !quantity) {
    return res.status(400).json({ error: 'missing required fields' });
  }

  const session = await mongoose.startSession();
  try {
    let reservation;
    await session.withTransaction(async () => {
      const listing = await Listing.findOneAndUpdate(
        {
          _id: listingId,
          status: 'active',
          expireAt: { $gt: new Date() },
          $expr: { $gte: ['$quantity', { $add: ['$quantityReserved', quantity] }] },
        },
        { $inc: { quantityReserved: quantity } },
        { new: true, session }
      );
      if (!listing) throw new Error('INSUFFICIENT_STOCK');

      const { price } = decayPrice(listing);
      reservation = await Reservation.create(
        [{
          listingId,
          buyerId,
          buyerName,
          quantity,
          lockedPrice: price,
          pickupCode: generatePickupCode(),
          expiresAt: new Date(Date.now() + 2 * 3_600_000), // 2h pickup hold
        }],
        { session }
      );
      reservation = reservation[0];
    });
    res.status(201).json(reservation);
  } catch (err) {
    const status = err.message === 'INSUFFICIENT_STOCK' ? 409 : 500;
    res.status(status).json({ error: err.message === 'INSUFFICIENT_STOCK' ? 'not enough stock remaining' : err.message });
  } finally {
    await session.endSession();
  }
});

// POST /api/reservations/:code/pickup — confirm pickup in store
router.post('/:code/pickup', async (req, res) => {
  const reservation = await Reservation.findOneAndUpdate(
    { pickupCode: req.params.code, status: 'held' },
    { status: 'picked_up', $unset: { expiresAt: 1 } }, // stop TTL countdown
    { new: true }
  );
  if (!reservation) return res.status(404).json({ error: 'reservation not found or already completed' });

  await Listing.findByIdAndUpdate(reservation.listingId, { status: 'sold' });
  res.json(reservation);
});

// GET /api/reservations/buyer/:buyerId
router.get('/buyer/:buyerId', async (req, res) => {
  const reservations = await Reservation.find({ buyerId: req.params.buyerId }).sort({ createdAt: -1 });
  res.json(reservations);
});

export default router;
