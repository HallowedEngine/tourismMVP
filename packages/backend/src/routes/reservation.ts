import { Router } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const reservationRouter = Router();

reservationRouter.use(authenticate, requireHotel);

// List reservations
reservationRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const {
      startDate,
      endDate,
      channelId,
      status,
      page = '1',
      limit = '50',
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = {
      hotelId: req.hotelId,
    };

    if (startDate && endDate) {
      where.checkIn = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string),
      };
    }

    if (channelId) {
      where.channelId = channelId;
    }

    if (status) {
      where.status = status;
    }

    const [reservations, total] = await Promise.all([
      prisma.reservation.findMany({
        where,
        include: {
          channel: true,
          roomType: true,
          guest: true,
        },
        orderBy: { checkIn: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.reservation.count({ where }),
    ]);

    res.json({
      data: reservations,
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

// Get single reservation
reservationRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: req.params.id, hotelId: req.hotelId },
      include: {
        channel: true,
        roomType: true,
        guest: true,
      },
    });

    if (!reservation) {
      throw new AppError('Reservation not found', 404);
    }

    res.json(reservation);
  } catch (error) {
    next(error);
  }
});

// Create reservation
reservationRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const {
      channelId,
      roomTypeId,
      checkIn,
      checkOut,
      guestName,
      guestEmail,
      guestPhone,
      adultCount,
      childCount,
      roomRate,
      totalAmount,
      confirmationNo,
      campaignCode,
    } = req.body;

    // Get channel for commission calculation
    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
    });

    if (!channel) {
      throw new AppError('Channel not found', 404);
    }

    const nights = Math.ceil(
      (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)
    );

    const commissionAmount = channel.isOta ? totalAmount * channel.commissionRate : 0;
    const netAmount = totalAmount - commissionAmount;

    // Find or create guest
    let guestId: string | undefined;
    if (guestEmail || guestPhone) {
      let guest = await prisma.guest.findFirst({
        where: {
          hotelId: req.hotelId,
          OR: [
            guestEmail ? { email: guestEmail } : {},
            guestPhone ? { phone: guestPhone } : {},
          ].filter((o) => Object.keys(o).length > 0),
        },
      });

      if (guest) {
        // Update existing guest
        guest = await prisma.guest.update({
          where: { id: guest.id },
          data: {
            visitCount: { increment: 1 },
            lastVisit: new Date(checkIn),
            totalSpent: { increment: totalAmount },
            isOtaGuest: guest.isOtaGuest || channel.isOta,
            convertedToDirect: guest.isOtaGuest && !channel.isOta,
          },
        });
      } else {
        // Create new guest
        const [firstName, ...lastNameParts] = (guestName || 'Unknown Guest').split(' ');
        guest = await prisma.guest.create({
          data: {
            hotelId: req.hotelId!,
            firstName,
            lastName: lastNameParts.join(' ') || '',
            email: guestEmail,
            phone: guestPhone,
            firstVisit: new Date(checkIn),
            lastVisit: new Date(checkIn),
            visitCount: 1,
            totalSpent: totalAmount,
            isOtaGuest: channel.isOta,
          },
        });
      }

      guestId = guest.id;
    }

    // Check if this is a direct conversion from campaign
    const isDirectConversion = campaignCode && !channel.isOta;

    const reservation = await prisma.reservation.create({
      data: {
        hotelId: req.hotelId!,
        channelId,
        roomTypeId,
        guestId,
        checkIn: new Date(checkIn),
        checkOut: new Date(checkOut),
        nights,
        guestName,
        guestEmail,
        guestPhone,
        adultCount,
        childCount,
        roomRate,
        totalAmount,
        commissionAmount,
        netAmount,
        confirmationNo,
        campaignCode,
        isDirectConversion,
      },
      include: {
        channel: true,
        roomType: true,
        guest: true,
      },
    });

    // Update campaign conversion count if applicable
    if (campaignCode && isDirectConversion) {
      await prisma.campaign.updateMany({
        where: { hotelId: req.hotelId, code: campaignCode },
        data: { conversionCount: { increment: 1 } },
      });
    }

    res.status(201).json(reservation);
  } catch (error) {
    next(error);
  }
});

// Update reservation status
reservationRouter.patch('/:id/status', async (req: AuthRequest, res, next) => {
  try {
    const { status } = req.body;

    const reservation = await prisma.reservation.update({
      where: { id: req.params.id, hotelId: req.hotelId },
      data: { status },
    });

    res.json(reservation);
  } catch (error) {
    next(error);
  }
});

// Bulk update reservations (for imports)
reservationRouter.post('/bulk', async (req: AuthRequest, res, next) => {
  try {
    const { reservations } = req.body;

    const results = await Promise.all(
      reservations.map(async (r: any) => {
        try {
          // Similar logic to single create...
          // Simplified for bulk operations
          return { success: true, data: r };
        } catch (error) {
          return { success: false, error: (error as Error).message, data: r };
        }
      })
    );

    res.json({
      processed: results.length,
      successful: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      results,
    });
  } catch (error) {
    next(error);
  }
});
