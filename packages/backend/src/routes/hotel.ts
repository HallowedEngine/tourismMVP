import { Router } from 'express';
import { prisma } from '../utils/prisma.js';
import { authenticate, requireHotel, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const hotelRouter = Router();

hotelRouter.use(authenticate);

// Get current hotel
hotelRouter.get('/current', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const hotel = await prisma.hotel.findUnique({
      where: { id: req.hotelId },
      include: {
        roomTypes: true,
        _count: {
          select: {
            guests: true,
            reservations: true,
          },
        },
      },
    });

    if (!hotel) {
      throw new AppError('Hotel not found', 404);
    }

    res.json(hotel);
  } catch (error) {
    next(error);
  }
});

// Update hotel settings
hotelRouter.patch('/current', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const {
      name,
      totalRooms,
      email,
      phone,
      address,
      city,
      minPrice,
      maxPrice,
      pricingMode,
      directBookingUrl,
      directBookingPhone,
      directBookingEmail,
    } = req.body;

    const hotel = await prisma.hotel.update({
      where: { id: req.hotelId },
      data: {
        name,
        totalRooms,
        email,
        phone,
        address,
        city,
        minPrice,
        maxPrice,
        pricingMode,
        directBookingUrl,
        directBookingPhone,
        directBookingEmail,
      },
    });

    res.json(hotel);
  } catch (error) {
    next(error);
  }
});

// Room Types
hotelRouter.get('/room-types', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const roomTypes = await prisma.roomType.findMany({
      where: { hotelId: req.hotelId },
      orderBy: { basePrice: 'asc' },
    });

    res.json(roomTypes);
  } catch (error) {
    next(error);
  }
});

hotelRouter.post('/room-types', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const { name, code, capacity, roomCount, basePrice } = req.body;

    const roomType = await prisma.roomType.create({
      data: {
        hotelId: req.hotelId!,
        name,
        code,
        capacity,
        roomCount,
        basePrice,
      },
    });

    res.status(201).json(roomType);
  } catch (error) {
    next(error);
  }
});

hotelRouter.patch('/room-types/:id', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, capacity, roomCount, basePrice } = req.body;

    const roomType = await prisma.roomType.update({
      where: { id, hotelId: req.hotelId },
      data: { name, code, capacity, roomCount, basePrice },
    });

    res.json(roomType);
  } catch (error) {
    next(error);
  }
});

// Special Dates
hotelRouter.get('/special-dates', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const specialDates = await prisma.specialDate.findMany({
      where: {
        hotelId: req.hotelId,
        ...(startDate && endDate
          ? {
              date: {
                gte: new Date(startDate as string),
                lte: new Date(endDate as string),
              },
            }
          : {}),
      },
      orderBy: { date: 'asc' },
    });

    res.json(specialDates);
  } catch (error) {
    next(error);
  }
});

hotelRouter.post('/special-dates', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    const { date, name, type, priceMultiplier } = req.body;

    const specialDate = await prisma.specialDate.create({
      data: {
        hotelId: req.hotelId!,
        date: new Date(date),
        name,
        type,
        priceMultiplier,
      },
    });

    res.status(201).json(specialDate);
  } catch (error) {
    next(error);
  }
});

hotelRouter.delete('/special-dates/:id', requireHotel, async (req: AuthRequest, res, next) => {
  try {
    await prisma.specialDate.delete({
      where: { id: req.params.id, hotelId: req.hotelId },
    });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
