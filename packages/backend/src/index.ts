import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { hotelRouter } from './routes/hotel.js';
import { reservationRouter } from './routes/reservation.js';
import { importRouter } from './routes/import.js';
import { guestRouter } from './routes/guest.js';
import { campaignRouter } from './routes/campaign.js';
import { dashboardRouter } from './routes/dashboard.js';
import { pricingRouter } from './routes/pricing.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/hotels', hotelRouter);
app.use('/api/reservations', reservationRouter);
app.use('/api/import', importRouter);
app.use('/api/guests', guestRouter);
app.use('/api/campaigns', campaignRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/pricing', pricingRouter);

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Tourism MVP Backend - Ready`);
});

export default app;
