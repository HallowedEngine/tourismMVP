import { Router } from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { recalculateDayStats } from '../services/statsService.js';

export const importRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(csv|xlsx|xls)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV and Excel files are allowed'));
    }
  },
});

importRouter.use(authenticate, requireHotel);

// Get or create channel by name
async function getOrCreateChannel(channelName: string): Promise<string> {
  const normalizedName = channelName.trim().toLowerCase();

  // Map common variations
  const channelMap: Record<string, { name: string; code: string; isOta: boolean; commission: number }> = {
    'booking': { name: 'Booking.com', code: 'BOOKING', isOta: true, commission: 0.15 },
    'booking.com': { name: 'Booking.com', code: 'BOOKING', isOta: true, commission: 0.15 },
    'expedia': { name: 'Expedia', code: 'EXPEDIA', isOta: true, commission: 0.18 },
    'hotels.com': { name: 'Hotels.com', code: 'HOTELS', isOta: true, commission: 0.20 },
    'agoda': { name: 'Agoda', code: 'AGODA', isOta: true, commission: 0.15 },
    'airbnb': { name: 'Airbnb', code: 'AIRBNB', isOta: true, commission: 0.03 },
    'direct': { name: 'Direct', code: 'DIRECT', isOta: false, commission: 0 },
    'direkt': { name: 'Direct', code: 'DIRECT', isOta: false, commission: 0 },
    'website': { name: 'Website', code: 'WEBSITE', isOta: false, commission: 0 },
    'phone': { name: 'Phone', code: 'PHONE', isOta: false, commission: 0 },
    'telefon': { name: 'Phone', code: 'PHONE', isOta: false, commission: 0 },
    'walk-in': { name: 'Walk-in', code: 'WALKIN', isOta: false, commission: 0 },
    'walkin': { name: 'Walk-in', code: 'WALKIN', isOta: false, commission: 0 },
  };

  const mapped = channelMap[normalizedName];

  if (mapped) {
    let channel = await prisma.channel.findUnique({ where: { code: mapped.code } });
    if (!channel) {
      channel = await prisma.channel.create({
        data: {
          name: mapped.name,
          code: mapped.code,
          isOta: mapped.isOta,
          commissionRate: mapped.commission,
        },
      });
    }
    return channel.id;
  }

  // Unknown channel - create as OTA with default commission
  const code = normalizedName.toUpperCase().replace(/\s+/g, '_').slice(0, 20);
  let channel = await prisma.channel.findUnique({ where: { code } });
  if (!channel) {
    channel = await prisma.channel.create({
      data: {
        name: channelName.trim(),
        code,
        isOta: true,
        commissionRate: 0.15, // Default 15% for unknown OTAs
      },
    });
  }
  return channel.id;
}

// Parse date from various formats
function parseDate(value: any): Date | null {
  if (!value) return null;

  if (value instanceof Date) return value;

  const str = String(value).trim();

  // Try ISO format first
  const isoDate = new Date(str);
  if (!isNaN(isoDate.getTime())) return isoDate;

  // Try DD/MM/YYYY or DD.MM.YYYY
  const dmyMatch = str.match(/^(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{4})$/);
  if (dmyMatch) {
    return new Date(parseInt(dmyMatch[3]), parseInt(dmyMatch[2]) - 1, parseInt(dmyMatch[1]));
  }

  // Try Excel date number
  if (typeof value === 'number') {
    const excelDate = new Date((value - 25569) * 86400 * 1000);
    if (!isNaN(excelDate.getTime())) return excelDate;
  }

  return null;
}

// Import reservations from CSV/Excel
importRouter.post('/reservations', upload.single('file'), async (req: AuthRequest, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('No file uploaded', 400);
    }

    let rows: any[];

    // Parse file based on type
    if (req.file.originalname.endsWith('.csv')) {
      const content = req.file.buffer.toString('utf-8');
      rows = parse(content, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } else {
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    }

    if (rows.length === 0) {
      throw new AppError('File is empty', 400);
    }

    // Column mapping (support Turkish and English)
    const columnMap: Record<string, string[]> = {
      checkIn: ['check_in', 'checkin', 'check-in', 'giris', 'giriş', 'arrival', 'arrival_date'],
      checkOut: ['check_out', 'checkout', 'check-out', 'cikis', 'çıkış', 'departure', 'departure_date'],
      guestName: ['guest_name', 'name', 'misafir', 'müşteri', 'ad_soyad', 'guest'],
      guestEmail: ['email', 'e-mail', 'eposta', 'e-posta', 'mail'],
      guestPhone: ['phone', 'telefon', 'tel', 'mobile', 'gsm'],
      channel: ['channel', 'kanal', 'source', 'kaynak', 'ota'],
      roomType: ['room_type', 'oda_tipi', 'room', 'oda'],
      totalAmount: ['total', 'amount', 'tutar', 'toplam', 'price', 'fiyat', 'total_amount'],
      roomRate: ['rate', 'room_rate', 'gecelik', 'nightly', 'oda_fiyati'],
      confirmationNo: ['confirmation', 'confirmation_no', 'rezervasyon_no', 'booking_id', 'res_no'],
      adultCount: ['adults', 'yetişkin', 'adult_count', 'pax'],
      childCount: ['children', 'çocuk', 'child_count'],
    };

    // Find actual column names
    const firstRow = rows[0];
    const actualColumns: Record<string, string> = {};

    for (const [key, aliases] of Object.entries(columnMap)) {
      for (const alias of aliases) {
        const found = Object.keys(firstRow).find(
          (col) => col.toLowerCase().replace(/\s+/g, '_') === alias
        );
        if (found) {
          actualColumns[key] = found;
          break;
        }
      }
    }

    // Validate required columns
    if (!actualColumns.checkIn || !actualColumns.checkOut) {
      throw new AppError('Missing required columns: check-in and check-out dates', 400);
    }

    const results = {
      total: rows.length,
      success: 0,
      failed: 0,
      errors: [] as { row: number; error: string }[],
    };

    // Process each row
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];

      try {
        const checkIn = parseDate(row[actualColumns.checkIn]);
        const checkOut = parseDate(row[actualColumns.checkOut]);

        if (!checkIn || !checkOut) {
          throw new Error('Invalid dates');
        }

        const nights = Math.ceil(
          (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (nights <= 0) {
          throw new Error('Check-out must be after check-in');
        }

        // Get channel
        const channelName = row[actualColumns.channel] || 'Direct';
        const channelId = await getOrCreateChannel(channelName);
        const channel = await prisma.channel.findUnique({ where: { id: channelId } });

        // Calculate amounts
        const totalAmount = parseFloat(row[actualColumns.totalAmount]) || 0;
        const roomRate = parseFloat(row[actualColumns.roomRate]) || totalAmount / nights;
        const commissionAmount = channel?.isOta
          ? totalAmount * (channel.commissionRate || 0)
          : 0;
        const netAmount = totalAmount - commissionAmount;

        // Guest info
        const guestName = row[actualColumns.guestName] || 'Unknown Guest';
        const guestEmail = row[actualColumns.guestEmail];
        const guestPhone = row[actualColumns.guestPhone];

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
            guest = await prisma.guest.update({
              where: { id: guest.id },
              data: {
                visitCount: { increment: 1 },
                lastVisit: checkIn,
                totalSpent: { increment: totalAmount },
                isOtaGuest: guest.isOtaGuest || (channel?.isOta ?? false),
              },
            });
          } else {
            const [firstName, ...lastNameParts] = guestName.split(' ');
            guest = await prisma.guest.create({
              data: {
                hotelId: req.hotelId!,
                firstName,
                lastName: lastNameParts.join(' ') || '',
                email: guestEmail,
                phone: guestPhone,
                firstVisit: checkIn,
                lastVisit: checkIn,
                visitCount: 1,
                totalSpent: totalAmount,
                isOtaGuest: channel?.isOta ?? false,
              },
            });
          }

          guestId = guest.id;
        }

        // Create reservation
        await prisma.reservation.create({
          data: {
            hotelId: req.hotelId!,
            channelId,
            guestId,
            checkIn,
            checkOut,
            nights,
            guestName,
            guestEmail,
            guestPhone,
            adultCount: parseInt(row[actualColumns.adultCount]) || 2,
            childCount: parseInt(row[actualColumns.childCount]) || 0,
            roomRate,
            totalAmount,
            commissionAmount,
            netAmount,
            confirmationNo: row[actualColumns.confirmationNo],
          },
        });

        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          row: i + 2, // +2 for header row and 1-based index
          error: (error as Error).message,
        });
      }
    }

    // Recalculate day stats for affected dates
    await recalculateDayStats(req.hotelId!);

    res.json({
      message: `Import completed: ${results.success} successful, ${results.failed} failed`,
      ...results,
    });
  } catch (error) {
    next(error);
  }
});

// Get import template
importRouter.get('/template', (req, res) => {
  const template = [
    {
      check_in: '2024-01-15',
      check_out: '2024-01-18',
      guest_name: 'John Doe',
      email: 'john@example.com',
      phone: '+905551234567',
      channel: 'Booking.com',
      room_type: 'Standard',
      total_amount: 4500,
      room_rate: 1500,
      confirmation_no: 'BK123456',
      adults: 2,
      children: 0,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(template);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Reservations');

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=reservation_import_template.xlsx');
  res.send(buffer);
});
