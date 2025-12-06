import { prisma } from '../utils/prisma.js';

/**
 * Recalculate day stats for a hotel
 * This aggregates reservation data into daily statistics
 */
export async function recalculateDayStats(hotelId: string, startDate?: Date, endDate?: Date) {
  // Get hotel info
  const hotel = await prisma.hotel.findUnique({
    where: { id: hotelId },
  });

  if (!hotel) {
    throw new Error('Hotel not found');
  }

  // Determine date range
  const start = startDate || new Date('2020-01-01');
  const end = endDate || new Date(new Date().setFullYear(new Date().getFullYear() + 1));

  // Get all reservations in the date range
  const reservations = await prisma.reservation.findMany({
    where: {
      hotelId,
      checkIn: { lte: end },
      checkOut: { gte: start },
      status: { notIn: ['CANCELLED', 'NO_SHOW'] },
    },
    include: { channel: true },
  });

  // Build a map of date -> stats
  const dateStats: Map<string, {
    occupiedRooms: number;
    roomRevenue: number;
    extraRevenue: number;
    totalCommission: number;
    channelBreakdown: Record<string, { rooms: number; revenue: number; commission: number }>;
  }> = new Map();

  // Process each reservation
  for (const reservation of reservations) {
    const checkIn = new Date(reservation.checkIn);
    const checkOut = new Date(reservation.checkOut);
    const dailyRate = reservation.roomRate;
    const dailyCommission = reservation.commissionAmount / reservation.nights;

    // For each night of the stay
    const currentDate = new Date(checkIn);
    while (currentDate < checkOut) {
      const dateStr = currentDate.toISOString().split('T')[0];

      if (!dateStats.has(dateStr)) {
        dateStats.set(dateStr, {
          occupiedRooms: 0,
          roomRevenue: 0,
          extraRevenue: 0,
          totalCommission: 0,
          channelBreakdown: {},
        });
      }

      const stats = dateStats.get(dateStr)!;
      stats.occupiedRooms++;
      stats.roomRevenue += dailyRate;
      stats.totalCommission += dailyCommission;

      // Update channel breakdown
      const channelCode = reservation.channel.code;
      if (!stats.channelBreakdown[channelCode]) {
        stats.channelBreakdown[channelCode] = { rooms: 0, revenue: 0, commission: 0 };
      }
      stats.channelBreakdown[channelCode].rooms++;
      stats.channelBreakdown[channelCode].revenue += dailyRate;
      stats.channelBreakdown[channelCode].commission += dailyCommission;

      // Add extra revenue only on check-in date
      if (currentDate.getTime() === checkIn.getTime()) {
        stats.extraRevenue += reservation.extraRevenue;
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }
  }

  // Upsert day stats
  const upsertPromises = Array.from(dateStats.entries()).map(([dateStr, stats]) => {
    const date = new Date(dateStr);
    const totalRooms = hotel.totalRooms;
    const availableRooms = Math.max(0, totalRooms - stats.occupiedRooms);
    const occupancyRate = totalRooms > 0 ? stats.occupiedRooms / totalRooms : 0;
    const adr = stats.occupiedRooms > 0 ? stats.roomRevenue / stats.occupiedRooms : 0;
    const revPar = totalRooms > 0 ? stats.roomRevenue / totalRooms : 0;
    const totalRevenue = stats.roomRevenue + stats.extraRevenue;
    const netRevenue = totalRevenue - stats.totalCommission;

    return prisma.dayStat.upsert({
      where: {
        hotelId_date: { hotelId, date },
      },
      update: {
        totalRooms,
        occupiedRooms: stats.occupiedRooms,
        availableRooms,
        occupancyRate,
        roomRevenue: stats.roomRevenue,
        extraRevenue: stats.extraRevenue,
        totalRevenue,
        adr,
        revPar,
        totalCommission: stats.totalCommission,
        netRevenue,
        channelBreakdown: stats.channelBreakdown,
      },
      create: {
        hotelId,
        date,
        totalRooms,
        occupiedRooms: stats.occupiedRooms,
        availableRooms,
        occupancyRate,
        roomRevenue: stats.roomRevenue,
        extraRevenue: stats.extraRevenue,
        totalRevenue,
        adr,
        revPar,
        totalCommission: stats.totalCommission,
        netRevenue,
        channelBreakdown: stats.channelBreakdown,
      },
    });
  });

  await Promise.all(upsertPromises);

  return {
    daysProcessed: dateStats.size,
    dateRange: { start, end },
  };
}

/**
 * Get pickup rate (booking pace) for a specific date
 * Compares current bookings to same period last year
 */
export async function getPickupRate(
  hotelId: string,
  targetDate: Date,
  lookbackDays: number = 7
): Promise<number | null> {
  const now = new Date();
  const daysUntilTarget = Math.ceil(
    (targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (daysUntilTarget < 0) return null;

  // Get current bookings for target date
  const currentBookings = await prisma.reservation.count({
    where: {
      hotelId,
      checkIn: { lte: targetDate },
      checkOut: { gt: targetDate },
      status: { notIn: ['CANCELLED', 'NO_SHOW'] },
    },
  });

  // Get same date last year
  const lastYearDate = new Date(targetDate);
  lastYearDate.setFullYear(lastYearDate.getFullYear() - 1);

  // Get bookings for last year at same lead time
  const lastYearNow = new Date(now);
  lastYearNow.setFullYear(lastYearNow.getFullYear() - 1);

  const lastYearBookings = await prisma.reservation.count({
    where: {
      hotelId,
      checkIn: { lte: lastYearDate },
      checkOut: { gt: lastYearDate },
      status: { notIn: ['CANCELLED', 'NO_SHOW'] },
      createdAt: { lte: lastYearNow },
    },
  });

  if (lastYearBookings === 0) return null;

  return ((currentBookings - lastYearBookings) / lastYearBookings) * 100;
}

/**
 * Calculate future occupancy based on current bookings
 */
export async function getFutureOccupancy(
  hotelId: string,
  startDate: Date,
  endDate: Date
): Promise<Map<string, number>> {
  const hotel = await prisma.hotel.findUnique({
    where: { id: hotelId },
  });

  if (!hotel) {
    throw new Error('Hotel not found');
  }

  const reservations = await prisma.reservation.findMany({
    where: {
      hotelId,
      checkIn: { lte: endDate },
      checkOut: { gt: startDate },
      status: { notIn: ['CANCELLED', 'NO_SHOW'] },
    },
  });

  const occupancyMap = new Map<string, number>();
  const currentDate = new Date(startDate);

  while (currentDate <= endDate) {
    const dateStr = currentDate.toISOString().split('T')[0];
    let occupiedRooms = 0;

    for (const res of reservations) {
      if (
        new Date(res.checkIn) <= currentDate &&
        new Date(res.checkOut) > currentDate
      ) {
        occupiedRooms++;
      }
    }

    occupancyMap.set(
      dateStr,
      hotel.totalRooms > 0 ? (occupiedRooms / hotel.totalRooms) * 100 : 0
    );

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return occupancyMap;
}
