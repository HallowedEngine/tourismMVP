import { useState, useEffect } from 'react'
import { pricingApi } from '../services/api'
import { format, addDays, startOfMonth, endOfMonth } from 'date-fns'
import { tr } from 'date-fns/locale'
import {
  TrendingUp,
  TrendingDown,
  Check,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Calendar,
  AlertCircle,
} from 'lucide-react'

interface CalendarDay {
  date: string
  occupancy: number | null
  occupiedRooms: number
  availableRooms: number
  adr: number | null
  revenue: number
  suggestion: {
    id: string
    currentPrice: number
    suggestedPrice: number
    priceDiff: number
    reason: string
    status: string
  } | null
  specialDate: {
    name: string
    type: string
    priceMultiplier: number
  } | null
}

interface PricingStats {
  last30Days: {
    total: number
    accepted: number
    rejected: number
    acceptanceRate: number
  }
  pending: number
}

export default function Pricing() {
  const [calendarData, setCalendarData] = useState<CalendarDay[]>([])
  const [stats, setStats] = useState<PricingStats | null>(null)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [isLoading, setIsLoading] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)

  useEffect(() => {
    loadData()
  }, [currentMonth])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const startDate = format(startOfMonth(currentMonth), 'yyyy-MM-dd')
      const endDate = format(endOfMonth(addDays(currentMonth, 60)), 'yyyy-MM-dd')

      const [calendarRes, statsRes] = await Promise.all([
        pricingApi.getCalendar(startDate, endDate),
        pricingApi.getStats(),
      ])

      setCalendarData(calendarRes.data.calendar)
      setStats(statsRes.data)
    } catch (error) {
      console.error('Failed to load pricing data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleGenerate = async () => {
    setIsGenerating(true)
    try {
      const startDate = format(new Date(), 'yyyy-MM-dd')
      const endDate = format(addDays(new Date(), 30), 'yyyy-MM-dd')
      await pricingApi.generate(startDate, endDate)
      await loadData()
    } catch (error) {
      console.error('Failed to generate suggestions:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleAccept = async (id: string) => {
    try {
      await pricingApi.accept(id)
      await loadData()
    } catch (error) {
      console.error('Failed to accept suggestion:', error)
    }
  }

  const handleReject = async (id: string) => {
    try {
      await pricingApi.reject(id)
      await loadData()
    } catch (error) {
      console.error('Failed to reject suggestion:', error)
    }
  }

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 0,
    }).format(value)

  const getOccupancyColor = (occupancy: number | null) => {
    if (occupancy === null) return 'bg-gray-100'
    if (occupancy >= 80) return 'bg-green-100 text-green-800'
    if (occupancy >= 50) return 'bg-yellow-100 text-yellow-800'
    return 'bg-red-100 text-red-800'
  }

  const previousMonth = () => {
    setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))
  }

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fiyatlandırma (RMS-lite)</h1>
          <p className="text-gray-500">Akıllı fiyat önerileri alın</p>
        </div>
        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="btn-primary"
        >
          {isGenerating ? (
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-2" />
          )}
          Öneriler Üret
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-sm text-gray-500">Bekleyen Öneri</p>
          <p className="text-2xl font-bold text-primary-600">{stats?.pending || 0}</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Kabul Edilen (30 gün)</p>
          <p className="text-2xl font-bold text-green-600">
            {stats?.last30Days.accepted || 0}
          </p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Reddedilen (30 gün)</p>
          <p className="text-2xl font-bold text-red-600">
            {stats?.last30Days.rejected || 0}
          </p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Kabul Oranı</p>
          <p className="text-2xl font-bold">
            %{(stats?.last30Days.acceptanceRate || 0).toFixed(1)}
          </p>
        </div>
      </div>

      {/* Calendar Navigation */}
      <div className="card p-4">
        <div className="flex items-center justify-between">
          <button onClick={previousMonth} className="btn-secondary px-3 py-2">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-lg font-semibold">
            {format(currentMonth, 'MMMM yyyy', { locale: tr })}
          </h2>
          <button onClick={nextMonth} className="btn-secondary px-3 py-2">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar/Pricing Grid */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[800px]">
              {/* Grid Header */}
              <div className="grid grid-cols-7 gap-1 p-2 bg-gray-50 border-b">
                {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((day) => (
                  <div
                    key={day}
                    className="text-center text-xs font-medium text-gray-500 py-2"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="p-2">
                <div className="grid grid-cols-7 gap-1">
                  {calendarData.slice(0, 35).map((day, index) => {
                    const date = new Date(day.date)
                    const isToday =
                      format(date, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')

                    return (
                      <div
                        key={day.date}
                        className={`min-h-[120px] p-2 rounded-lg border ${
                          isToday ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                        }`}
                      >
                        {/* Date */}
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className={`text-sm font-medium ${
                              isToday ? 'text-primary-600' : 'text-gray-700'
                            }`}
                          >
                            {format(date, 'd')}
                          </span>
                          {day.specialDate && (
                            <span
                              className="text-xs bg-amber-100 text-amber-700 px-1 rounded"
                              title={day.specialDate.name}
                            >
                              {day.specialDate.name.slice(0, 3)}
                            </span>
                          )}
                        </div>

                        {/* Occupancy */}
                        {day.occupancy !== null && (
                          <div
                            className={`text-xs rounded px-1 py-0.5 mb-1 ${getOccupancyColor(
                              day.occupancy
                            )}`}
                          >
                            %{day.occupancy.toFixed(0)} dolu
                          </div>
                        )}

                        {/* Price Suggestion */}
                        {day.suggestion && day.suggestion.status === 'PENDING' && (
                          <div className="mt-1 p-1 bg-blue-50 rounded text-xs">
                            <div className="flex items-center gap-1">
                              {day.suggestion.priceDiff > 0 ? (
                                <TrendingUp className="w-3 h-3 text-green-600" />
                              ) : (
                                <TrendingDown className="w-3 h-3 text-red-600" />
                              )}
                              <span
                                className={
                                  day.suggestion.priceDiff > 0
                                    ? 'text-green-600'
                                    : 'text-red-600'
                                }
                              >
                                {day.suggestion.priceDiff > 0 ? '+' : ''}
                                {formatCurrency(day.suggestion.priceDiff)}
                              </span>
                            </div>
                            <div className="text-gray-500 truncate" title={day.suggestion.reason}>
                              {day.suggestion.reason.slice(0, 20)}...
                            </div>
                            <div className="flex gap-1 mt-1">
                              <button
                                onClick={() => handleAccept(day.suggestion!.id)}
                                className="flex-1 bg-green-100 text-green-700 rounded px-1 py-0.5 hover:bg-green-200"
                              >
                                <Check className="w-3 h-3 mx-auto" />
                              </button>
                              <button
                                onClick={() => handleReject(day.suggestion!.id)}
                                className="flex-1 bg-red-100 text-red-700 rounded px-1 py-0.5 hover:bg-red-200"
                              >
                                <X className="w-3 h-3 mx-auto" />
                              </button>
                            </div>
                          </div>
                        )}

                        {day.suggestion && day.suggestion.status === 'ACCEPTED' && (
                          <div className="mt-1 p-1 bg-green-50 rounded text-xs text-green-700">
                            <Check className="w-3 h-3 inline mr-1" />
                            Kabul edildi
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="card p-4">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Açıklama</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-green-100"></div>
            <span>Yüksek doluluk (≥80%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-yellow-100"></div>
            <span>Orta doluluk (50-80%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-red-100"></div>
            <span>Düşük doluluk (&lt;50%)</span>
          </div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-green-600" />
            <span>Fiyat artışı önerisi</span>
          </div>
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-red-600" />
            <span>Fiyat indirimi önerisi</span>
          </div>
        </div>
      </div>

      {/* Info Box */}
      <div className="card p-4 bg-blue-50 border-blue-200">
        <div className="flex gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-medium text-blue-900">RMS-lite Nasıl Çalışır?</h4>
            <p className="text-sm text-blue-700 mt-1">
              Sistem, doluluk oranı, geçmiş veriler ve özel günleri analiz ederek fiyat
              önerileri üretir. Önerileri kabul ettiğinizde sistem bu kararları öğrenir ve
              gelecekte daha iyi öneriler sunar. Şu an için öneriler manuel olarak kabul
              edilmelidir, otomatik PMS entegrasyonu sonraki sürümde eklenecektir.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
