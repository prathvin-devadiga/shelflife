import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import ListingCard from './components/ListingCard.jsx';
import Toast from './components/Toast.jsx';

const API = '/api';
const socket = io('http://localhost:4000');

export default function App() {
  const [listings, setListings] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [buyerName, setBuyerName] = useState('');

  const toast = (msg, kind = 'info') => {
    const id = Date.now();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  };

  const load = async () => {
    const res = await fetch(`${API}/listings`);
    setListings(await res.json());
  };

  useEffect(() => {
    load();
    socket.on('price_drop', (d) => {
      toast(`Price drop: ${d.title} → $${d.newPrice}`, 'drop');
      setListings((ls) => ls.map((l) => (l._id === d.listingId ? { ...l, currentPrice: d.newPrice } : l)));
    });
    socket.on('listing_new', (l) => {
      toast(`New rescue: ${l.title} at $${l.currentPrice}`, 'new');
      setListings((ls) => [l, ...ls]);
    });
    socket.on('listing_status', ({ listingId, status }) => {
      if (['sold', 'donated', 'expired'].includes(status)) {
        setListings((ls) => ls.filter((l) => l._id !== listingId));
      }
    });
    return () => socket.off();
  }, []);

  const reserve = async (listing, quantity) => {
    const name = buyerName || 'Guest Rescuer';
    const res = await fetch(`${API}/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId: listing._id, buyerId: name.toLowerCase().replace(/\s+/g, '-'), buyerName: name, quantity }),
    });
    if (res.status === 201) {
      const r = await res.json();
      toast(`Reserved! Pickup code: ${r.pickupCode} (locked at $${r.lockedPrice})`, 'ok');
      load();
    } else {
      const e = await res.json();
      toast(`Reservation failed: ${e.error}`, 'err');
    }
  };

  return (
    <div className="app">
      <header>
        <h1>🥬 ShelfLife</h1>
        <p>Rescue near-expiry food at dynamic discount prices — before it’s donated or gone.</p>
        <input
          placeholder="Your name (for reservations)"
          value={buyerName}
          onChange={(e) => setBuyerName(e.target.value)}
        />
      </header>

      <main className="grid">
        {listings.map((l) => (
          <ListingCard key={l._id} listing={l} onReserve={reserve} />
        ))}
        {listings.length === 0 && <p className="empty">No active rescues right now — check back soon.</p>}
      </main>

      <div className="toasts">
        {toasts.map((t) => (
          <Toast key={t.id} msg={t.msg} kind={t.kind} />
        ))}
      </div>
    </div>
  );
}
