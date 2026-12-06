import mongoose from 'mongoose';

const donationPartnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, enum: ['food_bank', 'shelter', 'community_kitchen', 'compost'], default: 'food_bank' },
    acceptsCategories: [{ type: String }], // e.g. ['produce', 'dairy', 'bakery']
    maxDailyCapacity: { type: Number, default: 100 },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
    contactEmail: String,
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

donationPartnerSchema.index({ location: '2dsphere' });
donationPartnerSchema.index({ active: 1, acceptsCategories: 1 });

export const DonationPartner = mongoose.model('DonationPartner', donationPartnerSchema);
