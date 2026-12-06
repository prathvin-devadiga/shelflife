import mongoose from 'mongoose';

/**
 * Listing — a near-expiry grocery item posted by a store.
 *
 * MongoDB hooks used:
 *  - TTL index on `expireAt`: the document is automatically deleted by
 *    MongoDB when the expiry time passes (no cron cleanup needed).
 *  - `priceUpdatedAt` / `currentPrice` are mutated by the decay worker;
 *    change streams watch this collection and broadcast live price drops.
 */
const listingSchema = new mongoose.Schema(
  {
    storeId: { type: String, required: true, index: true },
    storeName: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, default: 'general' },
    quantity: { type: Number, required: true, min: 1 },
    quantityReserved: { type: Number, default: 0, min: 0 },
    originalPrice: { type: Number, required: true, min: 0 },
    currentPrice: { type: Number, required: true, min: 0 },
    priceUpdatedAt: { type: Date, default: Date.now },

    // Absolute expiry of the food item (what the TTL index watches).
    expireAt: { type: Date, required: true },

    status: {
      type: String,
      enum: ['active', 'reserved', 'sold', 'donated', 'expired'],
      default: 'active',
      index: true,
    },

    // Set when unsold stock is routed to a donation partner.
    donationPartnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'DonationPartner', default: null },

    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
    },
  },
  { timestamps: true }
);

// --- MongoDB TTL index: documents literally expire at `expireAt` ----------
listingSchema.index({ expireAt: 1 }, { expireAt: 0 });
// Geospatial index for "near me" queries and donation routing.
listingSchema.index({ location: '2dsphere' });
listingSchema.index({ status: 1, expireAt: 1 });

listingSchema.virtual('quantityAvailable').get(function () {
  return Math.max(0, this.quantity - this.quantityReserved);
});

listingSchema.methods.isExpired = function () {
  return new Date() >= this.expireAt;
};

export const Listing = mongoose.model('Listing', listingSchema);
