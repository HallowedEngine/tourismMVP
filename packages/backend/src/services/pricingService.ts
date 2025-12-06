import { prisma } from '../utils/prisma.js';
import { getFutureOccupancy, getPickupRate } from './statsService.js';
import type { Hotel, RoomType, PricingMode } from '@prisma/client';

interface HotelWithRoomTypes extends Hotel {
  roomTypes: RoomType[];
}

interface PricingRule {
  id: string;
  name: string;
  priority: number;
  check: (context: PricingContext) => boolean;
  apply: (context: PricingContext) => { newPrice: number; reason: string };
}

interface PricingContext {
  date: Date;
  currentPrice: number;
  occupancyRate: number;
  daysUntilDate: number;
  pickupRate: number | null;
  isSpecialDate: boolean;
  specialDateMultiplier: number;
  hotel: HotelWithRoomTypes;
  roomType?: RoomType;
}

/**
 * Get pricing rules based on hotel's pricing mode
 */
function getPricingRules(mode: PricingMode): PricingRule[] {
  const aggressiveness = {
    CONSERVATIVE: { highBoost: 0.08, veryHighBoost: 0.12, lowDiscount: 0.05, lastMinuteDiscount: 0.10 },
    NORMAL: { highBoost: 0.10, veryHighBoost: 0.18, lowDiscount: 0.10, lastMinuteDiscount: 0.15 },
    AGGRESSIVE: { highBoost: 0.15, veryHighBoost: 0.25, lowDiscount: 0.15, lastMinuteDiscount: 0.25 },
  }[mode];

  return [
    // Priority 0: Special dates override everything
    {
      id: 'special_date',
      name: 'Özel Gün Çarpanı',
      priority: 0,
      check: (ctx) => ctx.isSpecialDate && ctx.specialDateMultiplier !== 1.0,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * ctx.specialDateMultiplier,
        reason: `Özel gün çarpanı uygulandı (x${ctx.specialDateMultiplier})`,
      }),
    },

    // Priority 1: Very high occupancy (>90%)
    {
      id: 'very_high_occupancy',
      name: 'Çok Yüksek Doluluk',
      priority: 1,
      check: (ctx) => ctx.occupancyRate >= 90,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * (1 + aggressiveness.veryHighBoost),
        reason: `Doluluk çok yüksek (%${ctx.occupancyRate.toFixed(0)}), fiyat artışı önerildi`,
      }),
    },

    // Priority 2: High occupancy + short lead time
    {
      id: 'high_occupancy_short_lead',
      name: 'Yüksek Doluluk + Yakın Tarih',
      priority: 2,
      check: (ctx) => ctx.occupancyRate >= 70 && ctx.daysUntilDate <= 7,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * (1 + aggressiveness.highBoost),
        reason: `Doluluk yüksek (%${ctx.occupancyRate.toFixed(0)}) ve ${ctx.daysUntilDate} gün kaldı`,
      }),
    },

    // Priority 3: High occupancy with positive pickup
    {
      id: 'high_occupancy_good_pickup',
      name: 'Yüksek Doluluk + İyi Satış Hızı',
      priority: 3,
      check: (ctx) => ctx.occupancyRate >= 60 && ctx.pickupRate !== null && ctx.pickupRate > 10,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * (1 + aggressiveness.highBoost * 0.8),
        reason: `Doluluk %${ctx.occupancyRate.toFixed(0)}, satış hızı geçen yıla göre %+${ctx.pickupRate?.toFixed(0)}`,
      }),
    },

    // Priority 4: Last minute low occupancy
    {
      id: 'last_minute_low',
      name: 'Son Dakika Düşük Doluluk',
      priority: 4,
      check: (ctx) => ctx.occupancyRate < 50 && ctx.daysUntilDate <= 3,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * (1 - aggressiveness.lastMinuteDiscount),
        reason: `Son dakika indirimi: doluluk %${ctx.occupancyRate.toFixed(0)}, ${ctx.daysUntilDate} gün kaldı`,
      }),
    },

    // Priority 5: Low occupancy medium lead time
    {
      id: 'low_occupancy_medium_lead',
      name: 'Düşük Doluluk + Orta Vadeli',
      priority: 5,
      check: (ctx) => ctx.occupancyRate < 30 && ctx.daysUntilDate <= 14,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * (1 - aggressiveness.lowDiscount),
        reason: `Düşük doluluk (%${ctx.occupancyRate.toFixed(0)}), kampanya önerildi`,
      }),
    },

    // Priority 6: Negative pickup rate
    {
      id: 'negative_pickup',
      name: 'Düşük Satış Hızı',
      priority: 6,
      check: (ctx) => ctx.pickupRate !== null && ctx.pickupRate < -20 && ctx.occupancyRate < 60,
      apply: (ctx) => ({
        newPrice: ctx.currentPrice * (1 - aggressiveness.lowDiscount * 0.7),
        reason: `Satış hızı geçen yıla göre düşük (%${ctx.pickupRate?.toFixed(0)})`,
      }),
    },
  ];
}

/**
 * Generate price suggestions for a hotel
 */
export async function generatePriceSuggestions(
  hotel: HotelWithRoomTypes,
  startDate: Date,
  endDate: Date
): Promise<any[]> {
  const rules = getPricingRules(hotel.pricingMode);
  const suggestions: any[] = [];

  // Get future occupancy
  const occupancyMap = await getFutureOccupancy(hotel.id, startDate, endDate);

  // Get special dates
  const specialDates = await prisma.specialDate.findMany({
    where: {
      hotelId: hotel.id,
      date: { gte: startDate, lte: endDate },
    },
  });

  const specialDateMap = new Map(
    specialDates.map((sd) => [sd.date.toISOString().split('T')[0], sd])
  );

  // Get base price (from hotel or average of room types)
  const basePrice = hotel.roomTypes.length > 0
    ? hotel.roomTypes.reduce((sum, rt) => sum + rt.basePrice, 0) / hotel.roomTypes.length
    : hotel.minPrice || 1000; // Default

  // Process each date
  const currentDate = new Date(startDate);
  const now = new Date();

  while (currentDate <= endDate) {
    const dateStr = currentDate.toISOString().split('T')[0];
    const daysUntil = Math.ceil(
      (currentDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    // Skip past dates
    if (daysUntil < 0) {
      currentDate.setDate(currentDate.getDate() + 1);
      continue;
    }

    const occupancyRate = occupancyMap.get(dateStr) || 0;
    const specialDate = specialDateMap.get(dateStr);
    const pickupRate = await getPickupRate(hotel.id, currentDate);

    // Build context
    const context: PricingContext = {
      date: new Date(currentDate),
      currentPrice: basePrice,
      occupancyRate,
      daysUntilDate: daysUntil,
      pickupRate,
      isSpecialDate: !!specialDate,
      specialDateMultiplier: specialDate?.priceMultiplier || 1.0,
      hotel,
    };

    // Find first applicable rule
    const sortedRules = [...rules].sort((a, b) => a.priority - b.priority);
    let appliedRule: PricingRule | null = null;

    for (const rule of sortedRules) {
      if (rule.check(context)) {
        appliedRule = rule;
        break;
      }
    }

    if (appliedRule) {
      const result = appliedRule.apply(context);

      // Apply min/max constraints
      let suggestedPrice = result.newPrice;
      if (hotel.minPrice && suggestedPrice < hotel.minPrice) {
        suggestedPrice = hotel.minPrice;
      }
      if (hotel.maxPrice && suggestedPrice > hotel.maxPrice) {
        suggestedPrice = hotel.maxPrice;
      }

      // Round to nearest 10
      suggestedPrice = Math.round(suggestedPrice / 10) * 10;

      const priceDiff = suggestedPrice - basePrice;

      // Only create suggestion if there's a meaningful difference
      if (Math.abs(priceDiff) >= 50) {
        // Check if suggestion already exists
        const existing = await prisma.priceSuggestion.findUnique({
          where: {
            hotelId_roomTypeId_date: {
              hotelId: hotel.id,
              roomTypeId: null,
              date: new Date(dateStr),
            },
          },
        });

        if (existing) {
          // Update existing
          await prisma.priceSuggestion.update({
            where: { id: existing.id },
            data: {
              currentPrice: basePrice,
              suggestedPrice,
              priceDiff,
              occupancyRate: occupancyRate / 100,
              daysUntilDate: daysUntil,
              pickupRate,
              reason: result.reason,
              ruleApplied: appliedRule.id,
              status: 'PENDING',
            },
          });
        } else {
          // Create new
          await prisma.priceSuggestion.create({
            data: {
              hotelId: hotel.id,
              date: new Date(dateStr),
              currentPrice: basePrice,
              suggestedPrice,
              priceDiff,
              occupancyRate: occupancyRate / 100,
              daysUntilDate: daysUntil,
              pickupRate,
              reason: result.reason,
              ruleApplied: appliedRule.id,
            },
          });
        }

        suggestions.push({
          date: dateStr,
          currentPrice: basePrice,
          suggestedPrice,
          priceDiff,
          reason: result.reason,
          rule: appliedRule.id,
        });
      }
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return suggestions;
}

/**
 * Get price suggestion statistics
 */
export async function getPricingSuggestionStats(hotelId: string) {
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

  const suggestions = await prisma.priceSuggestion.findMany({
    where: {
      hotelId,
      date: {
        gte: new Date(),
        lte: thirtyDaysFromNow,
      },
    },
  });

  const increases = suggestions.filter((s) => s.priceDiff > 0);
  const decreases = suggestions.filter((s) => s.priceDiff < 0);

  return {
    total: suggestions.length,
    increases: {
      count: increases.length,
      avgIncrease: increases.length > 0
        ? increases.reduce((sum, s) => sum + s.priceDiff, 0) / increases.length
        : 0,
    },
    decreases: {
      count: decreases.length,
      avgDecrease: decreases.length > 0
        ? Math.abs(decreases.reduce((sum, s) => sum + s.priceDiff, 0) / decreases.length)
        : 0,
    },
    pendingCount: suggestions.filter((s) => s.status === 'PENDING').length,
    acceptedCount: suggestions.filter((s) => s.status === 'ACCEPTED').length,
  };
}

/**
 * Calculate potential revenue impact of accepting all suggestions
 */
export async function calculatePotentialImpact(hotelId: string) {
  const hotel = await prisma.hotel.findUnique({
    where: { id: hotelId },
  });

  if (!hotel) return null;

  const pendingSuggestions = await prisma.priceSuggestion.findMany({
    where: {
      hotelId,
      status: 'PENDING',
      date: { gte: new Date() },
    },
  });

  // Get expected occupancy for these dates
  let totalPotentialIncrease = 0;

  for (const suggestion of pendingSuggestions) {
    // Assume same occupancy, calculate revenue difference
    const occupiedRooms = Math.round(suggestion.occupancyRate * hotel.totalRooms);
    const dailyImpact = occupiedRooms * suggestion.priceDiff;
    totalPotentialIncrease += dailyImpact;
  }

  return {
    pendingSuggestions: pendingSuggestions.length,
    potentialRevenueChange: totalPotentialIncrease,
    avgDailyImpact: pendingSuggestions.length > 0
      ? totalPotentialIncrease / pendingSuggestions.length
      : 0,
  };
}
