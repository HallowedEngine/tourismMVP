// Common types used across the frontend

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: 'SUPER_ADMIN' | 'HOTEL_ADMIN' | 'HOTEL_USER'
}

export interface Hotel {
  id: string
  name: string
  slug: string
  totalRooms: number
  email?: string
  phone?: string
  address?: string
  city?: string
  country: string
  currency: string
  timezone: string
  minPrice?: number
  maxPrice?: number
  pricingMode: 'CONSERVATIVE' | 'NORMAL' | 'AGGRESSIVE'
  directBookingUrl?: string
  directBookingPhone?: string
  directBookingEmail?: string
}

export interface RoomType {
  id: string
  hotelId: string
  name: string
  code: string
  capacity: number
  roomCount: number
  basePrice: number
}

export interface Guest {
  id: string
  hotelId: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
  firstVisit?: string
  lastVisit?: string
  visitCount: number
  totalSpent: number
  isOtaGuest: boolean
  convertedToDirect: boolean
}

export interface Channel {
  id: string
  name: string
  code: string
  isOta: boolean
  commissionRate: number
}

export interface Reservation {
  id: string
  hotelId: string
  guestId?: string
  roomTypeId?: string
  channelId: string
  confirmationNo?: string
  checkIn: string
  checkOut: string
  nights: number
  guestName?: string
  guestEmail?: string
  guestPhone?: string
  adultCount: number
  childCount: number
  roomRate: number
  totalAmount: number
  commissionAmount: number
  netAmount: number
  extraRevenue: number
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW'
  campaignCode?: string
  isDirectConversion: boolean
  channel?: Channel
  roomType?: RoomType
  guest?: Guest
}

export interface DayStat {
  id: string
  hotelId: string
  date: string
  totalRooms: number
  occupiedRooms: number
  availableRooms: number
  outOfOrderRooms: number
  occupancyRate: number
  roomRevenue: number
  extraRevenue: number
  totalRevenue: number
  adr: number
  revPar: number
  totalCommission: number
  netRevenue: number
  channelBreakdown?: Record<string, { rooms: number; revenue: number; commission: number }>
}

export interface Campaign {
  id: string
  hotelId: string
  name: string
  code: string
  type: 'POST_CHECKOUT' | 'PRE_SEASON' | 'SPECIAL_OFFER' | 'REMINDER'
  segmentType: 'ALL_GUESTS' | 'OTA_GUESTS_24M' | 'REPEAT_GUESTS' | 'HIGH_VALUE_GUESTS' | 'DIRECT_BOOKERS'
  subject?: string
  template: string
  discountType?: 'PERCENTAGE' | 'FIXED_AMOUNT'
  discountValue?: number
  isActive: boolean
  startDate?: string
  endDate?: string
  sentCount: number
  openCount: number
  conversionCount: number
}

export interface PriceSuggestion {
  id: string
  hotelId: string
  roomTypeId?: string
  date: string
  currentPrice: number
  suggestedPrice: number
  priceDiff: number
  occupancyRate: number
  daysUntilDate: number
  pickupRate?: number
  reason: string
  ruleApplied?: string
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED'
  acceptedAt?: string
}

export interface SpecialDate {
  id: string
  hotelId: string
  date: string
  name: string
  type: 'HOLIDAY' | 'RELIGIOUS' | 'EVENT' | 'LOCAL'
  priceMultiplier: number
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiResponse<T> {
  data: T
  pagination?: Pagination
}
