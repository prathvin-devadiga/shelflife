import mongoose from 'mongoose';

const donationSchema = new mongoose.Schema(
  {
    listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'DonationPartner', required: true },
    storeId: { type: String, required: true },
    title: String,
    quantity: { type: Number, required: true },
    category: String,
    routedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['routed', 'accepted', 'collected'], default: 'routed', index: true },
  },
  { timestamps: true }
);

export const Donation = mongoose.model('Donation', donationSchema);
