/**
 * Decay worker — recomputes decayed prices for all active listings and
 * persists only when the price band changed. Persistence triggers the
 * change stream watcher, which broadcasts live price drops to buyers.
 *
 * Run standalone:  node services/decayWorker.js
 * Or it self-starts from index.js every DECAY_INTERVAL_MS.
 */
import { connectDB } from '../config/db.js';
import { Listing } from '../models/Listing.js';
import { decayPrice } from './pricing.js';
import { sweepDonations } from './donationRouter.js';

export async function decayTick() {
  const now = new Date();
  const active = await Listing.find({ status: 'active' });
  const changed = [];

  for (const listing of active) {
    const { price, remainingMs } = decayPrice(listing, now);
    if (remainingMs <= 0) {
      await Listing.findByIdAndUpdate(listing._id, { status: 'expired', currentPrice: 0 });
      continue;
    }
    if (price !== listing.currentPrice) {
      await Listing.findByIdAndUpdate(listing._id, {
        currentPrice: price,
        priceUpdatedAt: now,
      });
      changed.push({ id: listing._id, title: listing.title, price });
    }
  }

  const routed = await sweepDonations();
  return { changed, routed: routed.length };
}

const isMain = process.argv[1] && process.argv[1].endsWith('decayWorker.js');
if (isMain) {
  await connectDB();
  const result = await decayTick();
  console.log(`decay tick: ${result.changed.length} price drops, ${result.routed} donations routed`);
  await import('mongoose').then((m) => m.default.disconnect());
}
