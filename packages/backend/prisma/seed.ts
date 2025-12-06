import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create channels
  const channels = await Promise.all([
    prisma.channel.upsert({
      where: { code: 'BOOKING' },
      update: {},
      create: {
        name: 'Booking.com',
        code: 'BOOKING',
        isOta: true,
        commissionRate: 0.15,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'EXPEDIA' },
      update: {},
      create: {
        name: 'Expedia',
        code: 'EXPEDIA',
        isOta: true,
        commissionRate: 0.18,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'DIRECT' },
      update: {},
      create: {
        name: 'Direct',
        code: 'DIRECT',
        isOta: false,
        commissionRate: 0,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'PHONE' },
      update: {},
      create: {
        name: 'Phone',
        code: 'PHONE',
        isOta: false,
        commissionRate: 0,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'WALKIN' },
      update: {},
      create: {
        name: 'Walk-in',
        code: 'WALKIN',
        isOta: false,
        commissionRate: 0,
      },
    }),
  ]);

  console.log(`Created ${channels.length} channels`);

  // Create demo hotel
  const hotel = await prisma.hotel.upsert({
    where: { slug: 'demo-hotel' },
    update: {},
    create: {
      name: 'Demo Hotel',
      slug: 'demo-hotel',
      totalRooms: 60,
      email: 'info@demohotel.com',
      phone: '+90 212 555 1234',
      address: 'Taksim Meydanı No:1',
      city: 'Istanbul',
      country: 'TR',
      currency: 'TRY',
      minPrice: 800,
      maxPrice: 3000,
      pricingMode: 'NORMAL',
      directBookingUrl: 'https://demohotel.com/rezervasyon',
      directBookingPhone: '+90 212 555 1234',
      directBookingEmail: 'rezervasyon@demohotel.com',
    },
  });

  console.log(`Created hotel: ${hotel.name}`);

  // Create room types
  const roomTypes = await Promise.all([
    prisma.roomType.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: 'STD' } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: 'Standard Oda',
        code: 'STD',
        capacity: 2,
        roomCount: 30,
        basePrice: 1200,
      },
    }),
    prisma.roomType.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: 'DLX' } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: 'Deluxe Oda',
        code: 'DLX',
        capacity: 2,
        roomCount: 20,
        basePrice: 1800,
      },
    }),
    prisma.roomType.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: 'STE' } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: 'Suite',
        code: 'STE',
        capacity: 4,
        roomCount: 10,
        basePrice: 2800,
      },
    }),
  ]);

  console.log(`Created ${roomTypes.length} room types`);

  // Create demo user
  const hashedPassword = await bcrypt.hash('demo123', 12);
  const user = await prisma.user.upsert({
    where: { email: 'demo@demohotel.com' },
    update: {},
    create: {
      email: 'demo@demohotel.com',
      password: hashedPassword,
      firstName: 'Demo',
      lastName: 'User',
      hotelId: hotel.id,
      role: 'HOTEL_ADMIN',
    },
  });

  console.log(`Created user: ${user.email}`);

  // Create some demo guests
  const guestNames = [
    { firstName: 'Ahmet', lastName: 'Yılmaz', isOta: true },
    { firstName: 'Mehmet', lastName: 'Kaya', isOta: true },
    { firstName: 'Ayşe', lastName: 'Demir', isOta: true },
    { firstName: 'Fatma', lastName: 'Çelik', isOta: false },
    { firstName: 'Ali', lastName: 'Öztürk', isOta: true },
    { firstName: 'Zeynep', lastName: 'Arslan', isOta: false },
    { firstName: 'Mustafa', lastName: 'Şahin', isOta: true },
    { firstName: 'Elif', lastName: 'Yıldız', isOta: true },
    { firstName: 'John', lastName: 'Smith', isOta: true },
    { firstName: 'Maria', lastName: 'Garcia', isOta: true },
  ];

  const guests = await Promise.all(
    guestNames.map((g, i) =>
      prisma.guest.create({
        data: {
          hotelId: hotel.id,
          firstName: g.firstName,
          lastName: g.lastName,
          email: `${g.firstName.toLowerCase()}.${g.lastName.toLowerCase()}@example.com`,
          phone: `+90 555 ${String(1000000 + i).slice(-7)}`,
          isOtaGuest: g.isOta,
          visitCount: Math.floor(Math.random() * 3) + 1,
          totalSpent: Math.floor(Math.random() * 10000) + 2000,
        },
      })
    )
  );

  console.log(`Created ${guests.length} guests`);

  // Create sample reservations for the last 3 months
  const now = new Date();
  const threeMonthsAgo = new Date(now);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

  const bookingChannel = channels.find((c) => c.code === 'BOOKING')!;
  const expediaChannel = channels.find((c) => c.code === 'EXPEDIA')!;
  const directChannel = channels.find((c) => c.code === 'DIRECT')!;

  const reservations = [];
  const currentDate = new Date(threeMonthsAgo);

  while (currentDate <= now) {
    // Random number of reservations per day (5-15)
    const numReservations = Math.floor(Math.random() * 11) + 5;

    for (let i = 0; i < numReservations; i++) {
      const guest = guests[Math.floor(Math.random() * guests.length)];
      const roomType = roomTypes[Math.floor(Math.random() * roomTypes.length)];

      // Channel distribution: 60% Booking, 20% Expedia, 20% Direct
      const rand = Math.random();
      const channel = rand < 0.6 ? bookingChannel : rand < 0.8 ? expediaChannel : directChannel;

      const nights = Math.floor(Math.random() * 4) + 1;
      const checkIn = new Date(currentDate);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + nights);

      const roomRate = roomType.basePrice * (0.9 + Math.random() * 0.2); // ±10% variation
      const totalAmount = roomRate * nights;
      const commissionAmount = channel.isOta ? totalAmount * channel.commissionRate : 0;
      const netAmount = totalAmount - commissionAmount;

      reservations.push({
        hotelId: hotel.id,
        guestId: guest.id,
        roomTypeId: roomType.id,
        channelId: channel.id,
        checkIn,
        checkOut,
        nights,
        guestName: `${guest.firstName} ${guest.lastName}`,
        guestEmail: guest.email,
        guestPhone: guest.phone,
        adultCount: 2,
        childCount: 0,
        roomRate,
        totalAmount,
        commissionAmount,
        netAmount,
        status: 'CHECKED_OUT',
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  // Also add future reservations
  const futureDate = new Date(now);
  for (let d = 0; d < 60; d++) {
    futureDate.setDate(futureDate.getDate() + 1);

    // Varying occupancy for future dates
    const baseOccupancy = 0.4 + Math.random() * 0.4; // 40-80%
    const numReservations = Math.floor(hotel.totalRooms * baseOccupancy);

    for (let i = 0; i < Math.min(numReservations, 10); i++) {
      const guest = guests[Math.floor(Math.random() * guests.length)];
      const roomType = roomTypes[Math.floor(Math.random() * roomTypes.length)];

      const rand = Math.random();
      const channel = rand < 0.6 ? bookingChannel : rand < 0.8 ? expediaChannel : directChannel;

      const nights = Math.floor(Math.random() * 4) + 1;
      const checkIn = new Date(futureDate);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + nights);

      const roomRate = roomType.basePrice * (0.9 + Math.random() * 0.2);
      const totalAmount = roomRate * nights;
      const commissionAmount = channel.isOta ? totalAmount * channel.commissionRate : 0;
      const netAmount = totalAmount - commissionAmount;

      reservations.push({
        hotelId: hotel.id,
        guestId: guest.id,
        roomTypeId: roomType.id,
        channelId: channel.id,
        checkIn,
        checkOut,
        nights,
        guestName: `${guest.firstName} ${guest.lastName}`,
        guestEmail: guest.email,
        guestPhone: guest.phone,
        adultCount: 2,
        childCount: 0,
        roomRate,
        totalAmount,
        commissionAmount,
        netAmount,
        status: 'CONFIRMED',
      });
    }
  }

  // Batch insert reservations
  await prisma.reservation.createMany({
    data: reservations,
  });

  console.log(`Created ${reservations.length} reservations`);

  // Create some special dates
  const specialDates = [
    { date: new Date('2024-12-31'), name: 'Yılbaşı', type: 'HOLIDAY', multiplier: 1.5 },
    { date: new Date('2025-01-01'), name: 'Yılbaşı', type: 'HOLIDAY', multiplier: 1.5 },
    { date: new Date('2025-04-23'), name: '23 Nisan', type: 'HOLIDAY', multiplier: 1.2 },
    { date: new Date('2025-05-19'), name: '19 Mayıs', type: 'HOLIDAY', multiplier: 1.2 },
  ];

  for (const sd of specialDates) {
    await prisma.specialDate.upsert({
      where: { hotelId_date: { hotelId: hotel.id, date: sd.date } },
      update: {},
      create: {
        hotelId: hotel.id,
        date: sd.date,
        name: sd.name,
        type: sd.type as any,
        priceMultiplier: sd.multiplier,
      },
    });
  }

  console.log(`Created ${specialDates.length} special dates`);

  // Create sample campaigns
  const campaigns = [
    {
      name: 'Çıkış Sonrası Teşekkür',
      code: 'CHECKOUT24',
      type: 'POST_CHECKOUT',
      segmentType: 'OTA_GUESTS_24M',
      subject: 'Konaklamanız için teşekkür ederiz',
      template: `Merhaba {{GUEST_NAME}},

{{HOTEL_NAME}}'deki konaklamanız için teşekkür ederiz.

Bir sonraki gelişinizde doğrudan otelimiz üzerinden rezervasyon yaparsanız, {{DISCOUNT_RATE}} daha avantajlı fiyat ve daha esnek iptal hakkı sunuyoruz.

Rezervasyon için:
{{DIRECT_CHANNEL_INFO}}

Kampanya kodunuz: {{CAMPAIGN_CODE}}

Sizi tekrar ağırlamaktan mutluluk duyarız.

Saygılarımızla,
{{HOTEL_NAME}}`,
      discountType: 'PERCENTAGE',
      discountValue: 10,
    },
    {
      name: 'Yaz Sezonu Kampanyası',
      code: 'SUMMER2024',
      type: 'PRE_SEASON',
      segmentType: 'OTA_GUESTS_24M',
      subject: 'Yaz sezonu için özel fırsat!',
      template: `Merhaba {{GUEST_NAME}},

Bu yaz {{HOTEL_NAME}}'e özel fiyatlarla dönün!

Direkt kanaldan rezervasyon yaparak {{DISCOUNT_RATE}} indirim kazanın.

Kampanya kodu: {{CAMPAIGN_CODE}}
Rezervasyon: {{DIRECT_CHANNEL_INFO}}

Sizi bekliyoruz!`,
      discountType: 'PERCENTAGE',
      discountValue: 15,
    },
  ];

  for (const c of campaigns) {
    await prisma.campaign.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: c.code } },
      update: {},
      create: {
        hotelId: hotel.id,
        ...c,
        isActive: true,
      } as any,
    });
  }

  console.log(`Created ${campaigns.length} campaigns`);

  // Calculate day stats
  console.log('Calculating day stats...');

  // Group reservations by date
  const dayStatsMap = new Map<string, {
    occupiedRooms: number;
    roomRevenue: number;
    totalCommission: number;
    channelBreakdown: Record<string, { rooms: number; revenue: number; commission: number }>;
  }>();

  for (const res of reservations) {
    const checkIn = new Date(res.checkIn);
    const checkOut = new Date(res.checkOut);
    const dailyRate = res.roomRate;
    const dailyCommission = res.commissionAmount / res.nights;

    const current = new Date(checkIn);
    while (current < checkOut) {
      const dateStr = current.toISOString().split('T')[0];

      if (!dayStatsMap.has(dateStr)) {
        dayStatsMap.set(dateStr, {
          occupiedRooms: 0,
          roomRevenue: 0,
          totalCommission: 0,
          channelBreakdown: {},
        });
      }

      const stats = dayStatsMap.get(dateStr)!;
      stats.occupiedRooms++;
      stats.roomRevenue += dailyRate;
      stats.totalCommission += dailyCommission;

      const channelCode = res.channelId === bookingChannel.id ? 'BOOKING'
        : res.channelId === expediaChannel.id ? 'EXPEDIA' : 'DIRECT';

      if (!stats.channelBreakdown[channelCode]) {
        stats.channelBreakdown[channelCode] = { rooms: 0, revenue: 0, commission: 0 };
      }
      stats.channelBreakdown[channelCode].rooms++;
      stats.channelBreakdown[channelCode].revenue += dailyRate;
      stats.channelBreakdown[channelCode].commission += dailyCommission;

      current.setDate(current.getDate() + 1);
    }
  }

  // Create day stats
  const dayStatsData = Array.from(dayStatsMap.entries()).map(([dateStr, stats]) => {
    const availableRooms = Math.max(0, hotel.totalRooms - stats.occupiedRooms);
    const occupancyRate = hotel.totalRooms > 0 ? stats.occupiedRooms / hotel.totalRooms : 0;
    const adr = stats.occupiedRooms > 0 ? stats.roomRevenue / stats.occupiedRooms : 0;
    const revPar = hotel.totalRooms > 0 ? stats.roomRevenue / hotel.totalRooms : 0;
    const netRevenue = stats.roomRevenue - stats.totalCommission;

    return {
      hotelId: hotel.id,
      date: new Date(dateStr),
      totalRooms: hotel.totalRooms,
      occupiedRooms: stats.occupiedRooms,
      availableRooms,
      occupancyRate,
      roomRevenue: stats.roomRevenue,
      extraRevenue: 0,
      totalRevenue: stats.roomRevenue,
      adr,
      revPar,
      totalCommission: stats.totalCommission,
      netRevenue,
      channelBreakdown: stats.channelBreakdown,
    };
  });

  await prisma.dayStat.createMany({
    data: dayStatsData,
    skipDuplicates: true,
  });

  console.log(`Created ${dayStatsData.length} day stats`);

  console.log('Seed completed successfully!');
  console.log('\nDemo Login:');
  console.log('Email: demo@demohotel.com');
  console.log('Password: demo123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
