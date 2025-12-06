import { Router } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const guestRouter = Router();

guestRouter.use(authenticate, requireHotel);

// List guests with filtering
guestRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const {
      segment,
      search,
      page = '1',
      limit = '50',
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {
      hotelId: req.hotelId,
    };

    // Segment filtering
    switch (segment) {
      case 'ota':
        where.isOtaGuest = true;
        break;
      case 'direct':
        where.isOtaGuest = false;
        break;
      case 'converted':
        where.convertedToDirect = true;
        break;
      case 'repeat':
        where.visitCount = { gte: 2 };
        break;
      case 'high_value':
        where.totalSpent = { gte: 10000 }; // Configurable threshold
        break;
    }

    // Search
    if (search) {
      where.OR = [
        { firstName: { contains: search as string, mode: 'insensitive' } },
        { lastName: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
        { phone: { contains: search as string } },
      ];
    }

    const [guests, total] = await Promise.all([
      prisma.guest.findMany({
        where,
        orderBy: { lastVisit: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.guest.count({ where }),
    ]);

    res.json({
      data: guests,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get OTA guests segment (son 24 ay)
guestRouter.get('/segments/ota-last-24m', async (req: AuthRequest, res, next) => {
  try {
    const twentyFourMonthsAgo = new Date();
    twentyFourMonthsAgo.setMonth(twentyFourMonthsAgo.getMonth() - 24);

    const guests = await prisma.guest.findMany({
      where: {
        hotelId: req.hotelId,
        isOtaGuest: true,
        lastVisit: {
          gte: twentyFourMonthsAgo,
        },
        // Exclude those who already converted
        convertedToDirect: false,
        // Must have email for campaigns
        email: { not: null },
      },
      orderBy: { lastVisit: 'desc' },
    });

    // Get stats
    const stats = {
      totalGuests: guests.length,
      withEmail: guests.filter((g) => g.email).length,
      withPhone: guests.filter((g) => g.phone).length,
      repeatGuests: guests.filter((g) => g.visitCount > 1).length,
      totalSpent: guests.reduce((sum, g) => sum + g.totalSpent, 0),
    };

    res.json({
      segment: 'OTA_GUESTS_LAST_24M',
      stats,
      guests,
    });
  } catch (error) {
    next(error);
  }
});

// Get single guest with history
guestRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const guest = await prisma.guest.findUnique({
      where: { id: req.params.id, hotelId: req.hotelId },
      include: {
        reservations: {
          include: { channel: true },
          orderBy: { checkIn: 'desc' },
        },
        messageLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!guest) {
      throw new AppError('Guest not found', 404);
    }

    // Calculate additional stats
    const otaReservations = guest.reservations.filter((r) => r.channel.isOta);
    const directReservations = guest.reservations.filter((r) => !r.channel.isOta);

    res.json({
      ...guest,
      stats: {
        otaBookings: otaReservations.length,
        directBookings: directReservations.length,
        otaSpent: otaReservations.reduce((sum, r) => sum + r.totalAmount, 0),
        directSpent: directReservations.reduce((sum, r) => sum + r.totalAmount, 0),
        avgNights: guest.reservations.reduce((sum, r) => sum + r.nights, 0) / guest.reservations.length || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Update guest
guestRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const { firstName, lastName, email, phone } = req.body;

    const guest = await prisma.guest.update({
      where: { id: req.params.id, hotelId: req.hotelId },
      data: { firstName, lastName, email, phone },
    });

    res.json(guest);
  } catch (error) {
    next(error);
  }
});

// Get segment statistics
guestRouter.get('/stats/segments', async (req: AuthRequest, res, next) => {
  try {
    const twentyFourMonthsAgo = new Date();
    twentyFourMonthsAgo.setMonth(twentyFourMonthsAgo.getMonth() - 24);

    const [
      totalGuests,
      otaGuests,
      directGuests,
      convertedGuests,
      repeatGuests,
      highValueGuests,
    ] = await Promise.all([
      prisma.guest.count({ where: { hotelId: req.hotelId } }),
      prisma.guest.count({
        where: {
          hotelId: req.hotelId,
          isOtaGuest: true,
          lastVisit: { gte: twentyFourMonthsAgo },
        },
      }),
      prisma.guest.count({
        where: { hotelId: req.hotelId, isOtaGuest: false },
      }),
      prisma.guest.count({
        where: { hotelId: req.hotelId, convertedToDirect: true },
      }),
      prisma.guest.count({
        where: { hotelId: req.hotelId, visitCount: { gte: 2 } },
      }),
      prisma.guest.count({
        where: { hotelId: req.hotelId, totalSpent: { gte: 10000 } },
      }),
    ]);

    res.json({
      totalGuests,
      segments: {
        otaGuests24m: otaGuests,
        directGuests,
        convertedGuests,
        repeatGuests,
        highValueGuests,
      },
      conversionRate: otaGuests > 0 ? (convertedGuests / otaGuests) * 100 : 0,
    });
  } catch (error) {
    next(error);
  }
});
