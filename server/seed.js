/**
 * Seed demo data: 3 stores, 6 listings across decay bands, 3 donation partners.
 * Run: node seed.js
 */
import 'dotenv/config';
import { connectDB } from './config/db.js';
import { Listing } from './models/Listing.js';
import { DonationPartner } from './models/DonationPartner.js';
import { decayPrice } from './services/pricing.js';

const H = 3_600_000;

await connectDB();

const partners = await DonationPartner.insertMany([
  { name: 'City Food Bank', type: 'food_bank', acceptsCategories: ['produce', 'dairy', 'bakery'], location: { type: 'Point', coordinates: [-122.4194, 37.7749] } },
  { name: 'St. Mary Shelter', type: 'shelter', acceptsCategories: ['dairy', 'general'], location: { type: 'Point', coordinates: [-122.4313, 37.7837] } },
  { name: 'Green Table Kitchen', type: 'community_kitchen', acceptsCategories: ['produce'], location: { type: 'Point', coordinates: [-122.4058, 37.7908] } },
]);

const raw = [
  { storeId: 'store-1', storeName: 'Corner Grocer', title: 'Organic Sourdough Loaf', category: 'bakery', quantity: 8, originalPrice: 6.5, expiresInHours: 30 },
  { storeId: 'store-1', storeName: 'Corner Grocer', title: 'Whole Milk 1L', category: 'dairy', quantity: 20, originalPrice: 3.2, expiresInHours: 18 },
  { storeId: 'store-2', storeName: 'FreshMart', title: 'Baby Spinach 200g', category: 'produce', quantity: 15, originalPrice: 4.0, expiresInHours: 9 },
  { storeId: 'store-2', storeName: 'FreshMart', title: 'Greek Yogurt 500g', category: 'dairy', quantity: 12, originalPrice: 5.5, expiresInHours: 4 },
  { storeId: 'store-3', storeName: 'Daily Bite', title: 'Chicken Sandwich', category: 'general', quantity: 6, originalPrice: 7.9, expiresInHours: 1.2 },
  { storeId: 'store-3', storeName: 'Daily Bite', title: 'Bananas (bunch)', category: 'produce', quantity: 30, originalPrice: 2.1, expiresInHours: 48 },
];

const listings = [];
for (const item of raw) {
  const expireAt = new Date(Date.now() + item.expiresInHours * H);
  const { price } = decayPrice({ originalPrice: item.originalPrice, expireAt });
  listings.push({
    ...item,
    expireAt,
    currentPrice: price,
    location: { type: 'Point', coordinates: [-122.42 + Math.random() * 0.04, 37.77 + Math.random() * 0.03] },
  });
}
await Listing.insertMany(listings);

console.log(`Seeded ${listings.length} listings and ${partners.length} partners`);
process.exit(0);
