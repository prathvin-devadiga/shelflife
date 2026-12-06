import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    buyerId: { type: String, required: true, index: true },
    buyerName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lockedPrice: { type: Number, required: true }, // price at reservation time
    pickupCode: { type: String, unique: true }, // 6-digit pickup code
    status: {
      type: String,
      enum: ['held', 'picked_up', 'cancelled', 'no_show'],
      default: 'held',
      index: true,
    },
    expiresAt: { type: Date }, // hold expires if not picked up (TTL candidate)
  },
  { timestamps: true }
);

// Holds auto-expire after 2 hours if the buyer never shows up.
reservationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Reservation = mongoose.model('Reservation', reservationSchema);

export function generatePickupCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
