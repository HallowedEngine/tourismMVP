import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🏨 Veritabanı seed işlemi başlatılıyor...');

  // Kanalları oluştur
  const channels = await Promise.all([
    prisma.channel.upsert({
      where: { code: 'BOOKING' },
      update: {},
      create: {
        name: 'Booking.com',
        code: 'BOOKING',
        isOta: true,
        commissionRate: 0.15, // %15 komisyon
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
      where: { code: 'TRIVAGO' },
      update: {},
      create: {
        name: 'Trivago',
        code: 'TRIVAGO',
        isOta: true,
        commissionRate: 0.12,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'ODAMAX' },
      update: {},
      create: {
        name: 'Odamax',
        code: 'ODAMAX',
        isOta: true,
        commissionRate: 0.12,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'DIREKT' },
      update: {},
      create: {
        name: 'Direkt Rezervasyon',
        code: 'DIREKT',
        isOta: false,
        commissionRate: 0,
      },
    }),
    prisma.channel.upsert({
      where: { code: 'TELEFON' },
      update: {},
      create: {
        name: 'Telefon',
        code: 'TELEFON',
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
    prisma.channel.upsert({
      where: { code: 'ACENTE' },
      update: {},
      create: {
        name: 'Seyahat Acentesi',
        code: 'ACENTE',
        isOta: false,
        commissionRate: 0.10,
      },
    }),
  ]);

  console.log(`✅ ${channels.length} kanal oluşturuldu`);

  // Demo otel oluştur - İstanbul Taksim
  const hotel = await prisma.hotel.upsert({
    where: { slug: 'grand-taksim-otel' },
    update: {},
    create: {
      name: 'Grand Taksim Otel',
      slug: 'grand-taksim-otel',
      totalRooms: 75,
      email: 'info@grandtaksim.com.tr',
      phone: '+90 212 252 00 00',
      address: 'Cumhuriyet Caddesi No:45',
      city: 'İstanbul',
      district: 'Beyoğlu',
      country: 'Türkiye',
      postalCode: '34437',
      taxOffice: 'Beyoğlu',
      taxNumber: '1234567890',
      currency: 'TRY',
      timezone: 'Europe/Istanbul',
      vatRate: 0.10, // %10 KDV (konaklama)
      minPrice: 2500,
      maxPrice: 12000,
      pricingMode: 'NORMAL',
      directBookingUrl: 'https://grandtaksim.com.tr/rezervasyon',
      directBookingPhone: '+90 212 252 00 01',
      directBookingEmail: 'rezervasyon@grandtaksim.com.tr',
      whatsappNumber: '+90 532 252 00 00',
    },
  });

  console.log(`✅ Otel oluşturuldu: ${hotel.name}`);

  // Oda tiplerini oluştur
  const roomTypes = await Promise.all([
    prisma.roomType.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: 'STD' } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: 'Standart Oda',
        code: 'STD',
        capacity: 2,
        roomCount: 35,
        basePrice: 3500,
        description: 'Şehir manzaralı, klimalı, ücretsiz Wi-Fi',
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
        roomCount: 25,
        basePrice: 5000,
        description: 'Geniş oda, minibar, çalışma masası, Boğaz manzarası',
      },
    }),
    prisma.roomType.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: 'STE' } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: 'Junior Suit',
        code: 'STE',
        capacity: 3,
        roomCount: 10,
        basePrice: 7500,
        description: 'Oturma alanı, jakuzi, panoramik manzara',
      },
    }),
    prisma.roomType.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: 'KRL' } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: 'Kral Dairesi',
        code: 'KRL',
        capacity: 4,
        roomCount: 5,
        basePrice: 12000,
        description: 'Lüks suit, ayrı yatak odası, özel teras, butler hizmeti',
      },
    }),
  ]);

  console.log(`✅ ${roomTypes.length} oda tipi oluşturuldu`);

  // Demo kullanıcı oluştur
  const hashedPassword = await bcrypt.hash('demo123', 12);
  const user = await prisma.user.upsert({
    where: { email: 'demo@grandtaksim.com.tr' },
    update: {},
    create: {
      email: 'demo@grandtaksim.com.tr',
      password: hashedPassword,
      firstName: 'Ahmet',
      lastName: 'Yönetici',
      phone: '+90 532 123 45 67',
      hotelId: hotel.id,
      role: 'HOTEL_ADMIN',
    },
  });

  console.log(`✅ Kullanıcı oluşturuldu: ${user.email}`);

  // Demo misafirler - Türk ve yabancı karışımı
  const guestData = [
    { firstName: 'Ahmet', lastName: 'Yılmaz', isOta: true, nationality: 'TR', email: 'ahmet.yilmaz@gmail.com', phone: '+90 532 111 22 33' },
    { firstName: 'Mehmet', lastName: 'Kaya', isOta: true, nationality: 'TR', email: 'mehmet.kaya@hotmail.com', phone: '+90 533 222 33 44' },
    { firstName: 'Ayşe', lastName: 'Demir', isOta: true, nationality: 'TR', email: 'ayse.demir@yahoo.com', phone: '+90 534 333 44 55' },
    { firstName: 'Fatma', lastName: 'Çelik', isOta: false, nationality: 'TR', email: 'fatma.celik@gmail.com', phone: '+90 535 444 55 66' },
    { firstName: 'Ali', lastName: 'Öztürk', isOta: true, nationality: 'TR', email: 'ali.ozturk@outlook.com', phone: '+90 536 555 66 77' },
    { firstName: 'Zeynep', lastName: 'Arslan', isOta: false, nationality: 'TR', email: 'zeynep.arslan@gmail.com', phone: '+90 537 666 77 88' },
    { firstName: 'Mustafa', lastName: 'Şahin', isOta: true, nationality: 'TR', email: 'mustafa.sahin@hotmail.com', phone: '+90 538 777 88 99' },
    { firstName: 'Elif', lastName: 'Yıldız', isOta: true, nationality: 'TR', email: 'elif.yildiz@gmail.com', phone: '+90 539 888 99 00' },
    { firstName: 'John', lastName: 'Smith', isOta: true, nationality: 'US', email: 'john.smith@gmail.com', phone: '+1 555 123 4567' },
    { firstName: 'Maria', lastName: 'Garcia', isOta: true, nationality: 'ES', email: 'maria.garcia@gmail.com', phone: '+34 612 345 678' },
    { firstName: 'Hans', lastName: 'Mueller', isOta: true, nationality: 'DE', email: 'hans.mueller@web.de', phone: '+49 170 1234567' },
    { firstName: 'Pierre', lastName: 'Dubois', isOta: true, nationality: 'FR', email: 'pierre.dubois@orange.fr', phone: '+33 6 12 34 56 78' },
    { firstName: 'Ahmed', lastName: 'Al-Rashid', isOta: true, nationality: 'SA', email: 'ahmed.rashid@gmail.com', phone: '+966 50 123 4567' },
    { firstName: 'Yuki', lastName: 'Tanaka', isOta: true, nationality: 'JP', email: 'yuki.tanaka@yahoo.co.jp', phone: '+81 90 1234 5678' },
    { firstName: 'Emre', lastName: 'Karaca', isOta: false, nationality: 'TR', email: 'emre.karaca@gmail.com', phone: '+90 541 111 22 33' },
  ];

  const guests = await Promise.all(
    guestData.map((g) =>
      prisma.guest.create({
        data: {
          hotelId: hotel.id,
          firstName: g.firstName,
          lastName: g.lastName,
          email: g.email,
          phone: g.phone,
          nationality: g.nationality,
          isOtaGuest: g.isOta,
          emailConsent: true,
          visitCount: Math.floor(Math.random() * 4) + 1,
          totalSpent: Math.floor(Math.random() * 30000) + 5000,
        },
      })
    )
  );

  console.log(`✅ ${guests.length} misafir oluşturuldu`);

  // Rezervasyonları oluştur - son 3 ay + gelecek 2 ay
  const now = new Date();
  const threeMonthsAgo = new Date(now);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

  const bookingChannel = channels.find((c) => c.code === 'BOOKING')!;
  const expediaChannel = channels.find((c) => c.code === 'EXPEDIA')!;
  const direktChannel = channels.find((c) => c.code === 'DIREKT')!;
  const telefonChannel = channels.find((c) => c.code === 'TELEFON')!;

  const reservations: any[] = [];
  const currentDate = new Date(threeMonthsAgo);

  // Geçmiş rezervasyonlar
  while (currentDate <= now) {
    const numReservations = Math.floor(Math.random() * 12) + 8; // 8-20 rezervasyon/gün

    for (let i = 0; i < numReservations; i++) {
      const guest = guests[Math.floor(Math.random() * guests.length)];
      const roomType = roomTypes[Math.floor(Math.random() * roomTypes.length)];

      // Kanal dağılımı: %50 Booking, %20 Expedia, %20 Direkt, %10 Telefon
      const rand = Math.random();
      const channel = rand < 0.5 ? bookingChannel
        : rand < 0.7 ? expediaChannel
        : rand < 0.9 ? direktChannel
        : telefonChannel;

      const nights = Math.floor(Math.random() * 4) + 1;
      const checkIn = new Date(currentDate);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + nights);

      const roomRate = roomType.basePrice * (0.85 + Math.random() * 0.3); // ±15% varyasyon
      const totalAmount = roomRate * nights;
      const vatAmount = totalAmount * 0.10; // %10 KDV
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
        adultCount: Math.floor(Math.random() * 2) + 1,
        childCount: Math.random() > 0.7 ? 1 : 0,
        roomRate: Math.round(roomRate),
        totalAmount: Math.round(totalAmount),
        vatAmount: Math.round(vatAmount),
        commissionAmount: Math.round(commissionAmount),
        netAmount: Math.round(netAmount),
        status: 'CHECKED_OUT' as const,
        paymentStatus: 'PAID' as const,
      });
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  // Gelecek rezervasyonlar
  const futureDate = new Date(now);
  for (let d = 0; d < 60; d++) {
    futureDate.setDate(futureDate.getDate() + 1);

    // Değişen doluluk oranı (hafta sonları daha yoğun)
    const dayOfWeek = futureDate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 5 || dayOfWeek === 6;
    const baseOccupancy = isWeekend ? 0.6 + Math.random() * 0.3 : 0.4 + Math.random() * 0.35;
    const numReservations = Math.floor(hotel.totalRooms * baseOccupancy * 0.15);

    for (let i = 0; i < numReservations; i++) {
      const guest = guests[Math.floor(Math.random() * guests.length)];
      const roomType = roomTypes[Math.floor(Math.random() * roomTypes.length)];

      const rand = Math.random();
      const channel = rand < 0.5 ? bookingChannel
        : rand < 0.7 ? expediaChannel
        : rand < 0.9 ? direktChannel
        : telefonChannel;

      const nights = Math.floor(Math.random() * 4) + 1;
      const checkIn = new Date(futureDate);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkOut.getDate() + nights);

      const roomRate = roomType.basePrice * (0.9 + Math.random() * 0.25);
      const totalAmount = roomRate * nights;
      const vatAmount = totalAmount * 0.10;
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
        adultCount: Math.floor(Math.random() * 2) + 1,
        childCount: Math.random() > 0.7 ? 1 : 0,
        roomRate: Math.round(roomRate),
        totalAmount: Math.round(totalAmount),
        vatAmount: Math.round(vatAmount),
        commissionAmount: Math.round(commissionAmount),
        netAmount: Math.round(netAmount),
        status: 'CONFIRMED' as const,
        paymentStatus: 'PENDING' as const,
      });
    }
  }

  await prisma.reservation.createMany({ data: reservations });
  console.log(`✅ ${reservations.length} rezervasyon oluşturuldu`);

  // Türkiye'ye özgü özel günler (2024-2025)
  const specialDates = [
    // 2024
    { date: new Date('2024-12-31'), name: 'Yılbaşı Gecesi', type: 'HOLIDAY', multiplier: 1.8 },
    // 2025
    { date: new Date('2025-01-01'), name: 'Yılbaşı', type: 'HOLIDAY', multiplier: 1.5 },
    { date: new Date('2025-03-29'), name: 'Ramazan Bayramı 1. Gün', type: 'RELIGIOUS', multiplier: 1.6 },
    { date: new Date('2025-03-30'), name: 'Ramazan Bayramı 2. Gün', type: 'RELIGIOUS', multiplier: 1.5 },
    { date: new Date('2025-03-31'), name: 'Ramazan Bayramı 3. Gün', type: 'RELIGIOUS', multiplier: 1.4 },
    { date: new Date('2025-04-23'), name: '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı', type: 'HOLIDAY', multiplier: 1.3 },
    { date: new Date('2025-05-01'), name: 'Emek ve Dayanışma Günü', type: 'HOLIDAY', multiplier: 1.2 },
    { date: new Date('2025-05-19'), name: '19 Mayıs Atatürk\'ü Anma, Gençlik ve Spor Bayramı', type: 'HOLIDAY', multiplier: 1.3 },
    { date: new Date('2025-06-05'), name: 'Kurban Bayramı 1. Gün', type: 'RELIGIOUS', multiplier: 1.7 },
    { date: new Date('2025-06-06'), name: 'Kurban Bayramı 2. Gün', type: 'RELIGIOUS', multiplier: 1.6 },
    { date: new Date('2025-06-07'), name: 'Kurban Bayramı 3. Gün', type: 'RELIGIOUS', multiplier: 1.5 },
    { date: new Date('2025-06-08'), name: 'Kurban Bayramı 4. Gün', type: 'RELIGIOUS', multiplier: 1.4 },
    { date: new Date('2025-07-15'), name: '15 Temmuz Demokrasi ve Milli Birlik Günü', type: 'HOLIDAY', multiplier: 1.1 },
    { date: new Date('2025-08-30'), name: '30 Ağustos Zafer Bayramı', type: 'HOLIDAY', multiplier: 1.3 },
    { date: new Date('2025-10-29'), name: '29 Ekim Cumhuriyet Bayramı', type: 'HOLIDAY', multiplier: 1.4 },
    // Yarıyıl tatili
    { date: new Date('2025-01-24'), name: 'Yarıyıl Tatili Başlangıcı', type: 'SCHOOL_BREAK', multiplier: 1.25 },
    { date: new Date('2025-01-25'), name: 'Yarıyıl Tatili', type: 'SCHOOL_BREAK', multiplier: 1.3 },
    { date: new Date('2025-01-26'), name: 'Yarıyıl Tatili', type: 'SCHOOL_BREAK', multiplier: 1.3 },
    // Formula 1 İstanbul (varsayımsal)
    { date: new Date('2025-09-13'), name: 'Formula 1 İstanbul GP', type: 'EVENT', multiplier: 2.0 },
    { date: new Date('2025-09-14'), name: 'Formula 1 İstanbul GP', type: 'EVENT', multiplier: 2.0 },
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

  console.log(`✅ ${specialDates.length} özel tarih oluşturuldu`);

  // Kampanyalar
  const campaigns = [
    {
      name: 'Çıkış Sonrası Teşekkür',
      code: 'TESEKKUR24',
      type: 'POST_CHECKOUT',
      segmentType: 'OTA_GUESTS_24M',
      subject: 'Konaklamanız için teşekkür ederiz - Özel İndirim',
      template: `Sayın {{GUEST_NAME}},

{{HOTEL_NAME}}'deki konaklamanız için teşekkür ederiz.

Bir sonraki ziyaretinizde doğrudan bizimle rezervasyon yaparsanız:
✓ {{DISCOUNT_RATE}} indirim
✓ Esnek iptal koşulları
✓ Erken check-in / geç check-out imkanı
✓ Hoş geldiniz ikramı

📞 Rezervasyon: {{DIRECT_CHANNEL_INFO}}
🎫 Kampanya Kodu: {{CAMPAIGN_CODE}}

Sizi tekrar ağırlamak için sabırsızlanıyoruz.

Saygılarımızla,
{{HOTEL_NAME}} Ailesi`,
      discountType: 'PERCENTAGE',
      discountValue: 15,
    },
    {
      name: 'Yaz Sezonu Erken Rezervasyon',
      code: 'YAZ2025',
      type: 'PRE_SEASON',
      segmentType: 'OTA_GUESTS_24M',
      subject: '🌞 Yaz 2025 için Erken Rezervasyon Fırsatı!',
      template: `Merhaba {{GUEST_NAME}},

Bu yaz {{HOTEL_NAME}}'de unutulmaz bir tatil sizi bekliyor!

Direkt rezervasyonunuza özel:
🎁 {{DISCOUNT_RATE}} indirim
🏊 Havuz ve spa ücretsiz kullanım
🍳 Kahvaltı dahil

📅 Geçerlilik: 1 Haziran - 31 Ağustos 2025
📞 Rezervasyon: {{DIRECT_CHANNEL_INFO}}
🎫 Kod: {{CAMPAIGN_CODE}}

Bu fırsatı kaçırmayın!

{{HOTEL_NAME}}`,
      discountType: 'PERCENTAGE',
      discountValue: 20,
    },
    {
      name: 'Bayram Özel Teklifi',
      code: 'BAYRAM25',
      type: 'SPECIAL_OFFER',
      segmentType: 'REPEAT_GUESTS',
      subject: '🌙 Bayramda Özel Fiyatlarla Buluşalım',
      template: `Değerli Misafirimiz {{GUEST_NAME}},

Bayram tatilini {{HOTEL_NAME}}'de geçirmeye ne dersiniz?

Sadık misafirlerimize özel:
✨ {{DISCOUNT_RATE}} indirim
✨ Çocuklara özel aktiviteler
✨ Bayram kahvaltısı ikramı

📞 Hemen Rezervasyon: {{DIRECT_CHANNEL_INFO}}
🎫 İndirim Kodu: {{CAMPAIGN_CODE}}

Bayramınızı kutlar, sağlıklı günler dileriz.

{{HOTEL_NAME}}`,
      discountType: 'FIXED_AMOUNT',
      discountValue: 500,
    },
  ];

  for (const c of campaigns) {
    await prisma.campaign.upsert({
      where: { hotelId_code: { hotelId: hotel.id, code: c.code } },
      update: {},
      create: {
        hotelId: hotel.id,
        name: c.name,
        code: c.code,
        type: c.type as any,
        segmentType: c.segmentType as any,
        subject: c.subject,
        template: c.template,
        discountType: c.discountType as any,
        discountValue: c.discountValue,
        isActive: true,
      },
    });
  }

  console.log(`✅ ${campaigns.length} kampanya oluşturuldu`);

  // Günlük istatistikleri hesapla
  console.log('📊 Günlük istatistikler hesaplanıyor...');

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

      // Kanal kodunu bul
      let channelCode = 'DIREKT';
      if (res.channelId === bookingChannel.id) channelCode = 'BOOKING';
      else if (res.channelId === expediaChannel.id) channelCode = 'EXPEDIA';
      else if (res.channelId === telefonChannel.id) channelCode = 'TELEFON';

      if (!stats.channelBreakdown[channelCode]) {
        stats.channelBreakdown[channelCode] = { rooms: 0, revenue: 0, commission: 0 };
      }
      stats.channelBreakdown[channelCode].rooms++;
      stats.channelBreakdown[channelCode].revenue += dailyRate;
      stats.channelBreakdown[channelCode].commission += dailyCommission;

      current.setDate(current.getDate() + 1);
    }
  }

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
      occupiedRooms: Math.min(stats.occupiedRooms, hotel.totalRooms),
      availableRooms: Math.max(availableRooms, 0),
      occupancyRate: Math.min(occupancyRate, 1),
      roomRevenue: Math.round(stats.roomRevenue),
      extraRevenue: 0,
      totalRevenue: Math.round(stats.roomRevenue),
      adr: Math.round(adr),
      revPar: Math.round(revPar),
      totalCommission: Math.round(stats.totalCommission),
      netRevenue: Math.round(netRevenue),
      channelBreakdown: stats.channelBreakdown,
    };
  });

  await prisma.dayStat.createMany({
    data: dayStatsData,
    skipDuplicates: true,
  });

  console.log(`✅ ${dayStatsData.length} günlük istatistik oluşturuldu`);

  console.log('\n🎉 Seed işlemi başarıyla tamamlandı!\n');
  console.log('═══════════════════════════════════════════');
  console.log('  Demo Giriş Bilgileri:');
  console.log('  📧 E-posta: demo@grandtaksim.com.tr');
  console.log('  🔑 Şifre:   demo123');
  console.log('═══════════════════════════════════════════\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed hatası:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
