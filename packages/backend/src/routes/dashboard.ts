import { Router } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate, requireHotel);

// Get dashboard summary
dashboardRouter.get('/summary', async (req: AuthRequest, res, next) => {
  try {
    const { period = 'month' } = req.query;

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case 'today':
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
    }

    // Get day stats for the period
    const dayStats = await prisma.dayStat.findMany({
      where: {
        hotelId: req.hotelId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { date: 'asc' },
    });

    // Calculate aggregates
    const totalRoomRevenue = dayStats.reduce((sum, d) => sum + d.roomRevenue, 0);
    const totalCommission = dayStats.reduce((sum, d) => sum + d.totalCommission, 0);
    const totalNetRevenue = dayStats.reduce((sum, d) => sum + d.netRevenue, 0);
    const avgOccupancy = dayStats.length > 0
      ? dayStats.reduce((sum, d) => sum + d.occupancyRate, 0) / dayStats.length
      : 0;
    const avgAdr = dayStats.length > 0
      ? dayStats.reduce((sum, d) => sum + d.adr, 0) / dayStats.length
      : 0;
    const avgRevPar = dayStats.length > 0
      ? dayStats.reduce((sum, d) => sum + d.revPar, 0) / dayStats.length
      : 0;

    // Get channel breakdown
    const channelData: Record<string, { revenue: number; rooms: number; commission: number }> = {};
    dayStats.forEach((stat) => {
      const breakdown = stat.channelBreakdown as Record<string, any> | null;
      if (breakdown) {
        Object.entries(breakdown).forEach(([channel, data]) => {
          if (!channelData[channel]) {
            channelData[channel] = { revenue: 0, rooms: 0, commission: 0 };
          }
          channelData[channel].revenue += data.revenue || 0;
          channelData[channel].rooms += data.rooms || 0;
          channelData[channel].commission += data.commission || 0;
        });
      }
    });

    // Calculate OTA vs Direct percentages
    let otaRevenue = 0;
    let directRevenue = 0;
    Object.entries(channelData).forEach(([channel, data]) => {
      if (['BOOKING', 'EXPEDIA', 'AGODA', 'HOTELS', 'AIRBNB'].includes(channel)) {
        otaRevenue += data.revenue;
      } else {
        directRevenue += data.revenue;
      }
    });

    const totalRevenue = otaRevenue + directRevenue;
    const directShare = totalRevenue > 0 ? (directRevenue / totalRevenue) * 100 : 0;
    const commissionRate = totalRoomRevenue > 0 ? (totalCommission / totalRoomRevenue) * 100 : 0;

    // Get campaign stats
    const campaigns = await prisma.campaign.findMany({
      where: { hotelId: req.hotelId },
    });
    const totalSent = campaigns.reduce((sum, c) => sum + c.sentCount, 0);
    const totalConversions = campaigns.reduce((sum, c) => sum + c.conversionCount, 0);

    res.json({
      period,
      dateRange: { startDate, endDate },
      metrics: {
        totalRoomRevenue,
        totalCommission,
        totalNetRevenue,
        avgOccupancy: avgOccupancy * 100,
        avgAdr,
        avgRevPar,
        directShare,
        commissionRate,
      },
      channelBreakdown: channelData,
      campaigns: {
        totalSent,
        totalConversions,
        conversionRate: totalSent > 0 ? (totalConversions / totalSent) * 100 : 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get occupancy chart data
dashboardRouter.get('/occupancy', async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      throw new AppError('Start date and end date are required', 400);
    }

    const dayStats = await prisma.dayStat.findMany({
      where: {
        hotelId: req.hotelId,
        date: {
          gte: new Date(startDate as string),
          lte: new Date(endDate as string),
        },
      },
      orderBy: { date: 'asc' },
    });

    res.json(
      dayStats.map((stat) => ({
        date: stat.date,
        occupancy: stat.occupancyRate * 100,
        adr: stat.adr,
        revPar: stat.revPar,
        revenue: stat.roomRevenue,
      }))
    );
  } catch (error) {
    next(error);
  }
});

// Get channel comparison
dashboardRouter.get('/channels', async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(new Date().setMonth(new Date().getMonth() - 1));
    const end = endDate ? new Date(endDate as string) : new Date();

    // Get reservations grouped by channel
    const reservations = await prisma.reservation.findMany({
      where: {
        hotelId: req.hotelId,
        checkIn: {
          gte: start,
          lte: end,
        },
      },
      include: { channel: true },
    });

    const channelStats: Record<string, {
      name: string;
      reservations: number;
      roomNights: number;
      revenue: number;
      commission: number;
      netRevenue: number;
      avgRate: number;
    }> = {};

    reservations.forEach((r) => {
      const channelCode = r.channel.code;
      if (!channelStats[channelCode]) {
        channelStats[channelCode] = {
          name: r.channel.name,
          reservations: 0,
          roomNights: 0,
          revenue: 0,
          commission: 0,
          netRevenue: 0,
          avgRate: 0,
        };
      }

      channelStats[channelCode].reservations++;
      channelStats[channelCode].roomNights += r.nights;
      channelStats[channelCode].revenue += r.totalAmount;
      channelStats[channelCode].commission += r.commissionAmount;
      channelStats[channelCode].netRevenue += r.netAmount;
    });

    // Calculate average rates
    Object.values(channelStats).forEach((stats) => {
      stats.avgRate = stats.roomNights > 0 ? stats.revenue / stats.roomNights : 0;
    });

    res.json({
      dateRange: { startDate: start, endDate: end },
      channels: Object.values(channelStats).sort((a, b) => b.revenue - a.revenue),
    });
  } catch (error) {
    next(error);
  }
});

// Compare with last year
dashboardRouter.get('/compare-last-year', async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      throw new AppError('Start date and end date are required', 400);
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    // Last year dates
    const lastYearStart = new Date(start);
    lastYearStart.setFullYear(lastYearStart.getFullYear() - 1);
    const lastYearEnd = new Date(end);
    lastYearEnd.setFullYear(lastYearEnd.getFullYear() - 1);

    const [currentStats, lastYearStats] = await Promise.all([
      prisma.dayStat.findMany({
        where: {
          hotelId: req.hotelId,
          date: { gte: start, lte: end },
        },
      }),
      prisma.dayStat.findMany({
        where: {
          hotelId: req.hotelId,
          date: { gte: lastYearStart, lte: lastYearEnd },
        },
      }),
    ]);

    const calculateAggregates = (stats: typeof currentStats) => ({
      totalRevenue: stats.reduce((sum, s) => sum + s.roomRevenue, 0),
      avgOccupancy: stats.length > 0
        ? stats.reduce((sum, s) => sum + s.occupancyRate, 0) / stats.length * 100
        : 0,
      avgAdr: stats.length > 0
        ? stats.reduce((sum, s) => sum + s.adr, 0) / stats.length
        : 0,
      avgRevPar: stats.length > 0
        ? stats.reduce((sum, s) => sum + s.revPar, 0) / stats.length
        : 0,
    });

    const current = calculateAggregates(currentStats);
    const lastYear = calculateAggregates(lastYearStats);

    const calculateChange = (curr: number, prev: number) =>
      prev > 0 ? ((curr - prev) / prev) * 100 : 0;

    res.json({
      current: { ...current, dateRange: { startDate: start, endDate: end } },
      lastYear: { ...lastYear, dateRange: { startDate: lastYearStart, endDate: lastYearEnd } },
      changes: {
        revenue: calculateChange(current.totalRevenue, lastYear.totalRevenue),
        occupancy: calculateChange(current.avgOccupancy, lastYear.avgOccupancy),
        adr: calculateChange(current.avgAdr, lastYear.avgAdr),
        revPar: calculateChange(current.avgRevPar, lastYear.avgRevPar),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get key performance indicators
dashboardRouter.get('/kpis', async (req: AuthRequest, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);

    // Get hotel info
    const hotel = await prisma.hotel.findUnique({
      where: { id: req.hotelId },
    });

    // Get today's stat
    const todayStat = await prisma.dayStat.findUnique({
      where: {
        hotelId_date: {
          hotelId: req.hotelId!,
          date: today,
        },
      },
    });

    // Get this month stats
    const thisMonthStats = await prisma.dayStat.findMany({
      where: {
        hotelId: req.hotelId,
        date: { gte: thisMonthStart, lte: today },
      },
    });

    // Get last month stats
    const lastMonthStats = await prisma.dayStat.findMany({
      where: {
        hotelId: req.hotelId,
        date: { gte: lastMonthStart, lte: lastMonthEnd },
      },
    });

    const calcAvg = (stats: typeof thisMonthStats, field: 'occupancyRate' | 'adr' | 'revPar') =>
      stats.length > 0 ? stats.reduce((sum, s) => sum + s[field], 0) / stats.length : 0;

    const calcTotal = (stats: typeof thisMonthStats, field: 'roomRevenue' | 'totalCommission' | 'netRevenue') =>
      stats.reduce((sum, s) => sum + s[field], 0);

    res.json({
      today: todayStat
        ? {
            occupancy: todayStat.occupancyRate * 100,
            roomsSold: todayStat.occupiedRooms,
            roomsAvailable: todayStat.availableRooms,
            revenue: todayStat.roomRevenue,
            adr: todayStat.adr,
          }
        : null,
      thisMonth: {
        avgOccupancy: calcAvg(thisMonthStats, 'occupancyRate') * 100,
        avgAdr: calcAvg(thisMonthStats, 'adr'),
        avgRevPar: calcAvg(thisMonthStats, 'revPar'),
        totalRevenue: calcTotal(thisMonthStats, 'roomRevenue'),
        totalCommission: calcTotal(thisMonthStats, 'totalCommission'),
        netRevenue: calcTotal(thisMonthStats, 'netRevenue'),
      },
      lastMonth: {
        avgOccupancy: calcAvg(lastMonthStats, 'occupancyRate') * 100,
        avgAdr: calcAvg(lastMonthStats, 'adr'),
        avgRevPar: calcAvg(lastMonthStats, 'revPar'),
        totalRevenue: calcTotal(lastMonthStats, 'roomRevenue'),
        totalCommission: calcTotal(lastMonthStats, 'totalCommission'),
        netRevenue: calcTotal(lastMonthStats, 'netRevenue'),
      },
      hotel: {
        totalRooms: hotel?.totalRooms || 0,
        name: hotel?.name,
      },
    });
  } catch (error) {
    next(error);
  }
});
