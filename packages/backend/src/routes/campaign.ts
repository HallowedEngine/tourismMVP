import { Router } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { sendCampaignEmails, schedulePostCheckoutEmail } from '../services/emailService.js';

export const campaignRouter = Router();

campaignRouter.use(authenticate, requireHotel);

// List campaigns
campaignRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const campaigns = await prisma.campaign.findMany({
      where: { hotelId: req.hotelId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(campaigns);
  } catch (error) {
    next(error);
  }
});

// Get campaign details with stats
campaignRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: req.params.id, hotelId: req.hotelId },
      include: {
        messageLogs: {
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        _count: {
          select: { messageLogs: true },
        },
      },
    });

    if (!campaign) {
      throw new AppError('Campaign not found', 404);
    }

    // Calculate detailed stats
    const messageStats = {
      pending: campaign.messageLogs.filter((m) => m.status === 'PENDING').length,
      sent: campaign.messageLogs.filter((m) => m.status === 'SENT').length,
      delivered: campaign.messageLogs.filter((m) => m.status === 'DELIVERED').length,
      opened: campaign.messageLogs.filter((m) => m.status === 'OPENED').length,
      failed: campaign.messageLogs.filter((m) => m.status === 'FAILED').length,
    };

    res.json({
      ...campaign,
      messageStats,
    });
  } catch (error) {
    next(error);
  }
});

// Create campaign
campaignRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    const {
      name,
      code,
      type,
      segmentType,
      subject,
      template,
      discountType,
      discountValue,
      startDate,
      endDate,
    } = req.body;

    // Check code uniqueness
    const existing = await prisma.campaign.findFirst({
      where: { hotelId: req.hotelId, code },
    });

    if (existing) {
      throw new AppError('Campaign code already exists', 400);
    }

    const campaign = await prisma.campaign.create({
      data: {
        hotelId: req.hotelId!,
        name,
        code: code.toUpperCase(),
        type,
        segmentType,
        subject,
        template,
        discountType,
        discountValue,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
      },
    });

    res.status(201).json(campaign);
  } catch (error) {
    next(error);
  }
});

// Update campaign
campaignRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const {
      name,
      subject,
      template,
      discountType,
      discountValue,
      startDate,
      endDate,
      isActive,
    } = req.body;

    const campaign = await prisma.campaign.update({
      where: { id: req.params.id, hotelId: req.hotelId },
      data: {
        name,
        subject,
        template,
        discountType,
        discountValue,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        isActive,
      },
    });

    res.json(campaign);
  } catch (error) {
    next(error);
  }
});

// Send campaign to segment
campaignRouter.post('/:id/send', async (req: AuthRequest, res, next) => {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: req.params.id, hotelId: req.hotelId },
    });

    if (!campaign) {
      throw new AppError('Campaign not found', 404);
    }

    // Get hotel info for placeholders
    const hotel = await prisma.hotel.findUnique({
      where: { id: req.hotelId },
    });

    // Get target guests based on segment
    let guests;
    const twentyFourMonthsAgo = new Date();
    twentyFourMonthsAgo.setMonth(twentyFourMonthsAgo.getMonth() - 24);

    switch (campaign.segmentType) {
      case 'OTA_GUESTS_24M':
        guests = await prisma.guest.findMany({
          where: {
            hotelId: req.hotelId,
            isOtaGuest: true,
            convertedToDirect: false,
            lastVisit: { gte: twentyFourMonthsAgo },
            email: { not: null },
          },
        });
        break;
      case 'REPEAT_GUESTS':
        guests = await prisma.guest.findMany({
          where: {
            hotelId: req.hotelId,
            visitCount: { gte: 2 },
            email: { not: null },
          },
        });
        break;
      case 'HIGH_VALUE_GUESTS':
        guests = await prisma.guest.findMany({
          where: {
            hotelId: req.hotelId,
            totalSpent: { gte: 10000 },
            email: { not: null },
          },
        });
        break;
      case 'DIRECT_BOOKERS':
        guests = await prisma.guest.findMany({
          where: {
            hotelId: req.hotelId,
            isOtaGuest: false,
            email: { not: null },
          },
        });
        break;
      default: // ALL_GUESTS
        guests = await prisma.guest.findMany({
          where: {
            hotelId: req.hotelId,
            email: { not: null },
          },
        });
    }

    if (guests.length === 0) {
      throw new AppError('No guests found for this segment', 400);
    }

    // Calculate discount text
    let discountText = '';
    if (campaign.discountType === 'PERCENTAGE' && campaign.discountValue) {
      discountText = `%${campaign.discountValue} indirim`;
    } else if (campaign.discountType === 'FIXED_AMOUNT' && campaign.discountValue) {
      discountText = `${campaign.discountValue} TL indirim`;
    }

    // Send emails
    const result = await sendCampaignEmails(
      campaign,
      guests,
      hotel!,
      discountText
    );

    // Update campaign stats
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        sentCount: { increment: result.sent },
      },
    });

    res.json({
      message: `Campaign sent to ${result.sent} guests`,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

// Get campaign templates
campaignRouter.get('/templates/defaults', async (req: AuthRequest, res, next) => {
  try {
    const templates = {
      post_checkout: {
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
      },
      pre_season: {
        subject: 'Yaz sezonu için özel fiyatlar',
        template: `Merhaba {{GUEST_NAME}},

{{HOTEL_NAME}}'de geçirdiğiniz güzel anları hatırlıyor musunuz?

Bu yaz sezonu için size özel {{DISCOUNT_RATE}} indirim fırsatı sunuyoruz!

Direkt kanaldan rezervasyon yaparak:
- OTA fiyatlarından daha uygun fiyat
- Esnek iptal koşulları
- Öncelikli oda seçimi

imkanlarından yararlanabilirsiniz.

Rezervasyon: {{DIRECT_CHANNEL_INFO}}
Kampanya kodu: {{CAMPAIGN_CODE}}

Görüşmek üzere!
{{HOTEL_NAME}}`,
      },
      special_offer: {
        subject: 'Size özel teklif',
        template: `Merhaba {{GUEST_NAME}},

Değerli misafirimiz olarak size özel bir teklif sunmak istiyoruz.

{{DISCOUNT_RATE}} indirimle konaklamanızı şimdiden planlayın!

Kampanya kodu: {{CAMPAIGN_CODE}}
Rezervasyon: {{DIRECT_CHANNEL_INFO}}

Bu fırsat sınırlı sürelidir.

{{HOTEL_NAME}}`,
      },
    };

    res.json(templates);
  } catch (error) {
    next(error);
  }
});

// Configure post-checkout automation
campaignRouter.post('/automation/post-checkout', async (req: AuthRequest, res, next) => {
  try {
    const { enabled, delayDays, campaignId } = req.body;

    // Store automation config (in real implementation, save to database)
    // For MVP, we'll process this during checkout

    res.json({
      message: 'Post-checkout automation configured',
      enabled,
      delayDays,
      campaignId,
    });
  } catch (error) {
    next(error);
  }
});

// Get campaign performance metrics
campaignRouter.get('/:id/metrics', async (req: AuthRequest, res, next) => {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: req.params.id, hotelId: req.hotelId },
    });

    if (!campaign) {
      throw new AppError('Campaign not found', 404);
    }

    // Get conversions (reservations with this campaign code)
    const conversions = await prisma.reservation.findMany({
      where: {
        hotelId: req.hotelId,
        campaignCode: campaign.code,
        isDirectConversion: true,
      },
      include: { channel: true },
    });

    const totalRevenue = conversions.reduce((sum, r) => sum + r.totalAmount, 0);
    const savedCommission = conversions.reduce((sum, r) => sum + r.commissionAmount, 0);

    res.json({
      campaign: {
        id: campaign.id,
        name: campaign.name,
        code: campaign.code,
        sentCount: campaign.sentCount,
        conversionCount: campaign.conversionCount,
      },
      metrics: {
        conversionRate: campaign.sentCount > 0
          ? (campaign.conversionCount / campaign.sentCount) * 100
          : 0,
        totalConversions: conversions.length,
        totalRevenue,
        savedCommission,
        avgBookingValue: conversions.length > 0
          ? totalRevenue / conversions.length
          : 0,
      },
    });
  } catch (error) {
    next(error);
  }
});
