/**
 * Dynamic Food Rescue Pricing Engine
 * ----------------------------------
 * Price decays in deterministic bands as expiry approaches. Buyers near
 * closing time get steeper discounts; unsold stock eventually hits the
 * donation floor and is routed to partners instead of landfill.
 *
 * Bands (fraction of original price):
 *   > 24h        -> 70%
 *   12h – 24h    -> 50%
 *   6h  – 12h    -> 35%
 *   2h  – 6h     -> 20%
 *   0h  – 2h     -> 10%  (last-rescue floor)
 *   <= DONATION_LEAD minutes -> routed to donation (price 0)
 */

export const DONATION_LEAD_MINUTES = 60;

export function priceBand(remainingMs) {
  const h = remainingMs / 3_600_000;
  if (h > 24) return 0.7;
  if (h > 12) return 0.5;
  if (h > 6) return 0.35;
  if (h > 2) return 0.2;
  if (h > 0) return 0.1;
  return 0;
}

export function decayPrice(listing, now = new Date()) {
  const remainingMs = listing.expireAt.getTime() - now.getTime();
  const band = priceBand(remainingMs);
  const price = Math.max(0, +(listing.originalPrice * band).toFixed(2));
  return { price, remainingMs, band };
}

export function needsDonationRouting(listing, now = new Date()) {
  const remainingMs = listing.expireAt.getTime() - now.getTime();
  const unsold = listing.quantity - listing.quantityReserved > 0;
  return unsold && remainingMs > 0 && remainingMs <= DONATION_LEAD_MINUTES * 60_000;
}
