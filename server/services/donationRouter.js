import { DonationPartner } from '../models/DonationPartner.js';
import { Donation } from '../models/Donation.js';
import { Listing } from '../models/Listing.js';

/**
 * Route unsold near-expiry stock to the nearest compatible donation partner
 * using a geospatial query ($near + category matching).
 */
export async function routeToDonation(listing) {
  const unsoldQty = listing.quantity - listing.quantityReserved;
  if (unsoldQty <= 0 || listing.donationPartnerId) return null;

  const partner = await DonationPartner.findOne({
    active: true,
    $or: [
      { acceptsCategories: listing.category },
      { acceptsCategories: { $size: 0 } },
    ],
    location: {
      $near: {
        $geometry: listing.location,
        $maxDistance: 15_000, // 15 km radius
      },
    },
  });

  if (!partner) return null; // no partner in range — leave for flash sale

  const donation = await Donation.create({
    listingId: listing._id,
    partnerId: partner._id,
    storeId: listing.storeId,
    title: listing.title,
    quantity: unsoldQty,
    category: listing.category,
  });

  await Listing.findByIdAndUpdate(listing._id, {
    donationPartnerId: partner._id,
    status: 'donated',
    currentPrice: 0,
  });

  return { donation, partner };
}

/** Bulk-routing sweep: called by decay worker for all listings needing routing. */
export async function sweepDonations() {
  const { needsDonationRouting } = await import('./pricing.js');
  const candidates = await Listing.find({ status: 'active', donationPartnerId: null });
  const results = [];
  for (const listing of candidates) {
    if (needsDonationRouting(listing)) {
      const routed = await routeToDonation(listing);
      if (routed) results.push(routed);
    }
  }
  return results;
}
