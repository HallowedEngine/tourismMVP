import { Router } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { generatePriceSuggestions } from '../services/pricingService.js';

export const pricingRouter = Router();

pricingRouter.use(authenticate, requireHotel);

// Get price suggestions for date range
pricingRouter.get('/suggestions', async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate, status } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date();
    const end = endDate
      ? new Date(endDate as string)
      : new Date(new Date().setDate(new Date().getDate() + 30));

    const where: any = {
      hotelId: req.hotelId,
      date: {
        gte: start,
        lte: end,
      },
    };

    if (status) {
      where.status = status;
    }

    const suggestions = await prisma.priceSuggestion.findMany({
      where,
      include: { roomType: true },
      orderBy: { date: 'asc' },
    });

    res.json(suggestions);
  } catch (error) {
    next(error);
  }
});

// Generate new price suggestions
pricingRouter.post('/generate', async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate } = req.body;

    const start = startDate ? new Date(startDate) : new Date();
    const end = endDate
      ? new Date(endDate)
      : new Date(new Date().setDate(new Date().getDate() + 30));

    const hotel = await prisma.hotel.findUnique({
      where: { id: req.hotelId },
      include: { roomTypes: true },
    });

    if (!hotel) {
      throw new AppError('Hotel not found', 404);
    }

    const suggestions = await generatePriceSuggestions(hotel, start, end);

    res.json({
      message: `Generated ${suggestions.length} price suggestions`,
      suggestions,
    });
  } catch (error) {
    next(error);
  }
});

// Accept price suggestion
pricingRouter.post('/suggestions/:id/accept', async (req: AuthRequest, res, next) => {
  try {
    const suggestion = await prisma.priceSuggestion.update({
      where: { id: req.params.id, hotelId: req.hotelId },
      data: {
        status: 'ACCEPTED',
        acceptedAt: new Date(),
        acceptedByUserId: req.userId,
      },
    });

    res.json(suggestion);
  } catch (error) {
    next(error);
  }
});

// Reject price suggestion
pricingRouter.post('/suggestions/:id/reject', async (req: AuthRequest, res, next) => {
  try {
    const suggestion = await prisma.priceSuggestion.update({
      where: { id: req.params.id, hotelId: req.hotelId },
      data: {
        status: 'REJECTED',
      },
    });

    res.json(suggestion);
  } catch (error) {
    next(error);
  }
});

// Bulk accept suggestions
pricingRouter.post('/suggestions/bulk-accept', async (req: AuthRequest, res, next) => {
  try {
    const { ids } = req.body;

    const result = await prisma.priceSuggestion.updateMany({
      where: {
        id: { in: ids },
        hotelId: req.hotelId,
        status: 'PENDING',
      },
      data: {
        status: 'ACCEPTED',
        acceptedAt: new Date(),
        acceptedByUserId: req.userId,
      },
    });

    res.json({
      message: `Accepted ${result.count} suggestions`,
      count: result.count,
    });
  } catch (error) {
    next(error);
  }
});

// Get calendar view with pricing
pricingRouter.get('/calendar', async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date();
    const end = endDate
      ? new Date(endDate as string)
      : new Date(new Date().setDate(new Date().getDate() + 60));

    // Get day stats
    const dayStats = await prisma.dayStat.findMany({
      where: {
        hotelId: req.hotelId,
        date: { gte: start, lte: end },
      },
      orderBy: { date: 'asc' },
    });

    // Get price suggestions
    const suggestions = await prisma.priceSuggestion.findMany({
      where: {
        hotelId: req.hotelId,
        date: { gte: start, lte: end },
      },
    });

    // Get special dates
    const specialDates = await prisma.specialDate.findMany({
      where: {
        hotelId: req.hotelId,
        date: { gte: start, lte: end },
      },
    });

    // Build calendar data
    const calendar: Record<string, any> = {};
    const currentDate = new Date(start);

    while (currentDate <= end) {
      const dateStr = currentDate.toISOString().split('T')[0];

      const dayStat = dayStats.find(
        (d) => d.date.toISOString().split('T')[0] === dateStr
      );

      const suggestion = suggestions.find(
        (s) => s.date.toISOString().split('T')[0] === dateStr
      );

      const special = specialDates.find(
        (s) => s.date.toISOString().split('T')[0] === dateStr
      );

      calendar[dateStr] = {
        date: dateStr,
        occupancy: dayStat?.occupancyRate ? dayStat.occupancyRate * 100 : null,
        occupiedRooms: dayStat?.occupiedRooms || 0,
        availableRooms: dayStat?.availableRooms || 0,
        adr: dayStat?.adr || null,
        revenue: dayStat?.roomRevenue || 0,
        suggestion: suggestion
          ? {
              id: suggestion.id,
              currentPrice: suggestion.currentPrice,
              suggestedPrice: suggestion.suggestedPrice,
              priceDiff: suggestion.priceDiff,
              reason: suggestion.reason,
              status: suggestion.status,
            }
          : null,
        specialDate: special
          ? {
              name: special.name,
              type: special.type,
              priceMultiplier: special.priceMultiplier,
            }
          : null,
      };

      currentDate.setDate(currentDate.getDate() + 1);
    }

    res.json({
      dateRange: { startDate: start, endDate: end },
      calendar: Object.values(calendar),
    });
  } catch (error) {
    next(error);
  }
});

// Get pricing rules
pricingRouter.get('/rules', async (req: AuthRequest, res, next) => {
  try {
    const hotel = await prisma.hotel.findUnique({
      where: { id: req.hotelId },
      select: {
        minPrice: true,
        maxPrice: true,
        pricingMode: true,
      },
    });

    // Default rules (in production, these would be configurable per hotel)
    const rules = {
      hotelSettings: hotel,
      rules: [
        {
          id: 'high_occupancy_boost',
          name: 'Yüksek Doluluk Artışı',
          description: 'Doluluk %70 üzerinde ve check-in 7 günden yakın ise fiyat artır',
          conditions: {
            occupancyMin: 70,
            daysUntilMax: 7,
          },
          action: {
            type: 'increase',
            percentage: hotel?.pricingMode === 'AGGRESSIVE' ? 15 : 10,
          },
          priority: 1,
        },
        {
          id: 'very_high_occupancy',
          name: 'Çok Yüksek Doluluk',
          description: 'Doluluk %90 üzerinde ise agresif fiyat artışı',
          conditions: {
            occupancyMin: 90,
          },
          action: {
            type: 'increase',
            percentage: hotel?.pricingMode === 'AGGRESSIVE' ? 25 : 15,
          },
          priority: 2,
        },
        {
          id: 'low_occupancy_discount',
          name: 'Düşük Doluluk İndirimi',
          description: 'Doluluk %30 altında ve check-in 14 günden yakın ise indirim öner',
          conditions: {
            occupancyMax: 30,
            daysUntilMax: 14,
          },
          action: {
            type: 'decrease',
            percentage: hotel?.pricingMode === 'CONSERVATIVE' ? 5 : 10,
          },
          priority: 3,
        },
        {
          id: 'last_minute',
          name: 'Son Dakika',
          description: 'Check-in 3 günden yakın ve doluluk düşük ise agresif indirim',
          conditions: {
            occupancyMax: 50,
            daysUntilMax: 3,
          },
          action: {
            type: 'decrease',
            percentage: hotel?.pricingMode === 'AGGRESSIVE' ? 20 : 15,
          },
          priority: 4,
        },
        {
          id: 'special_date',
          name: 'Özel Gün',
          description: 'Bayram, etkinlik gibi özel günlerde fiyat çarpanı uygula',
          conditions: {
            isSpecialDate: true,
          },
          action: {
            type: 'multiply',
            useSpecialDateMultiplier: true,
          },
          priority: 0,
        },
      ],
    };

    res.json(rules);
  } catch (error) {
    next(error);
  }
});

// Get pricing statistics
pricingRouter.get('/stats', async (req: AuthRequest, res, next) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalSuggestions,
      acceptedSuggestions,
      rejectedSuggestions,
      pendingSuggestions,
    ] = await Promise.all([
      prisma.priceSuggestion.count({
        where: { hotelId: req.hotelId, createdAt: { gte: thirtyDaysAgo } },
      }),
      prisma.priceSuggestion.count({
        where: {
          hotelId: req.hotelId,
          status: 'ACCEPTED',
          createdAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.priceSuggestion.count({
        where: {
          hotelId: req.hotelId,
          status: 'REJECTED',
          createdAt: { gte: thirtyDaysAgo },
        },
      }),
      prisma.priceSuggestion.count({
        where: {
          hotelId: req.hotelId,
          status: 'PENDING',
        },
      }),
    ]);

    const acceptanceRate = totalSuggestions > 0
      ? (acceptedSuggestions / totalSuggestions) * 100
      : 0;

    res.json({
      last30Days: {
        total: totalSuggestions,
        accepted: acceptedSuggestions,
        rejected: rejectedSuggestions,
        acceptanceRate,
      },
      pending: pendingSuggestions,
    });
  } catch (error) {
    next(error);
  }
});
