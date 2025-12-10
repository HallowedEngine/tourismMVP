// Common types used across the frontend
// Türkiye pazarı için özelleştirilmiş tipler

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
  whatsappNumber?: string
  address?: string
  district?: string
  city?: string
  postalCode?: string
  country: string
  currency: string
  timezone: string
  // Türkiye vergi bilgileri
  taxOffice?: string
  taxNumber?: string
  vatRate: number // KDV oranı (konaklama için %10)
  // Fiyatlandırma
  minPrice?: number
  maxPrice?: number
  pricingMode: 'CONSERVATIVE' | 'NORMAL' | 'AGGRESSIVE'
  // Direkt rezervasyon kanalları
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
  // Türkiye için kimlik bilgileri
  tcKimlikNo?: string
  nationality?: string
  passportNo?: string
  // KVKK uyumlu izinler
  emailConsent: boolean
  smsConsent: boolean
  whatsappConsent: boolean
  // Ziyaret bilgileri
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
  vatAmount: number // KDV tutarı
  commissionAmount: number
  netAmount: number
  extraRevenue: number
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'NO_SHOW'
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED'
  paymentMethod?: 'CASH' | 'CREDIT_CARD' | 'BANK_TRANSFER' | 'OTA_COLLECT'
  notes?: string
  specialRequests?: string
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
  type: 'POST_CHECKOUT' | 'PRE_SEASON' | 'SPECIAL_OFFER' | 'REMINDER' | 'BIRTHDAY' | 'LOYALTY'
  segmentType: 'ALL_GUESTS' | 'OTA_GUESTS_24M' | 'REPEAT_GUESTS' | 'HIGH_VALUE_GUESTS' | 'DIRECT_BOOKERS' | 'TURKISH_GUESTS' | 'FOREIGN_GUESTS'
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
  type: 'HOLIDAY' | 'RELIGIOUS' | 'EVENT' | 'LOCAL' | 'SCHOOL_BREAK'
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
