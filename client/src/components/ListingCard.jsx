import { useState } from 'react';

function timeLeft(expireAt) {
  const ms = new Date(expireAt) - Date.now();
  if (ms <= 0) return 'expired';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}

export default function ListingCard({ listing, onReserve }) {
  const [qty, setQty] = useState(1);
  const discount = Math.round((1 - listing.currentPrice / listing.originalPrice) * 100);
  const available = listing.quantity - listing.quantityReserved;

  return (
    <div className="card">
      <div className="card-top">
        <span className="badge">{listing.category}</span>
        <span className="timer">{timeLeft(listing.expireAt)}</span>
      </div>
      <h3>{listing.title}</h3>
      <p className="store">{listing.storeName}</p>
      <div className="price-row">
        <span className="price">${listing.currentPrice.toFixed(2)}</span>
        <span className="original">${listing.originalPrice.toFixed(2)}</span>
        <span className="discount">-{discount}%</span>
      </div>
      <p className="stock">{available} of {listing.quantity} available</p>
      <div className="actions">
        <input
          type="number"
          min="1"
          max={available}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Math.min(available, +e.target.value)))}
        />
        <button onClick={() => onReserve(listing, qty)} disabled={available === 0}>
          {available === 0 ? 'Sold out' : 'Reserve now'}
        </button>
      </div>
    </div>
  );
}
