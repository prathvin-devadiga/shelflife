import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import listingsRoutes from './routes/listings.js';
import reservationsRoutes from './routes/reservations.js';
import donationsRoutes from './routes/donations.js';
import { watchListings } from './services/changeStreams.js';
import { decayTick } from './services/decayWorker.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'shelflife' }));
app.use('/api/listings', listingsRoutes);
app.use('/api/reservations', reservationsRoutes);
app.use('/api/donations', donationsRoutes);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const DECAY_INTERVAL_MS = +(process.env.DECAY_INTERVAL_MS || 60_000);

const connection = await connectDB();
await watchListings(io, connection);
setInterval(() => decayTick().catch(console.error), DECAY_INTERVAL_MS);

const PORT = +(process.env.PORT || 4000);
server.listen(PORT, () => console.log(`ShelfLife API + WS on http://localhost:${PORT}`));
