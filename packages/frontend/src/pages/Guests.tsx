import { useState, useEffect } from 'react'
import { guestsApi } from '../services/api'
import { Search, Users, TrendingUp, Mail, Filter } from 'lucide-react'

interface Guest {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  visitCount: number
  totalSpent: number
  isOtaGuest: boolean
  convertedToDirect: boolean
  lastVisit: string
}

interface SegmentStats {
  totalGuests: number
  segments: {
    otaGuests24m: number
    directGuests: number
    convertedGuests: number
    repeatGuests: number
    highValueGuests: number
  }
  conversionRate: number
}

export default function Guests() {
  const [guests, setGuests] = useState<Guest[]>([])
  const [segmentStats, setSegmentStats] = useState<SegmentStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [segment, setSegment] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    loadData()
  }, [segment])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [guestsRes, statsRes] = await Promise.all([
        guestsApi.list({ segment, search }),
        guestsApi.getSegmentStats(),
      ])
      setGuests(guestsRes.data.data)
      setSegmentStats(statsRes.data)
    } catch (error) {
      console.error('Failed to load guests:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 0,
    }).format(value)

  const segments = [
    { value: '', label: 'Tüm Misafirler', count: segmentStats?.totalGuests },
    { value: 'ota', label: 'OTA Misafirleri', count: segmentStats?.segments.otaGuests24m },
    { value: 'direct', label: 'Direkt Misafirler', count: segmentStats?.segments.directGuests },
    { value: 'converted', label: 'Dönüşüm Yapanlar', count: segmentStats?.segments.convertedGuests },
    { value: 'repeat', label: 'Tekrar Gelenler', count: segmentStats?.segments.repeatGuests },
    { value: 'high_value', label: 'Yüksek Değerli', count: segmentStats?.segments.highValueGuests },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Misafirler</h1>
        <p className="text-gray-500">Misafir veritabanınızı yönetin</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Toplam Misafir</p>
              <p className="text-xl font-bold">{segmentStats?.totalGuests || 0}</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">OTA Misafirleri</p>
              <p className="text-xl font-bold">{segmentStats?.segments.otaGuests24m || 0}</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <Mail className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Dönüşüm Oranı</p>
              <p className="text-xl font-bold">%{(segmentStats?.conversionRate || 0).toFixed(1)}</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Tekrar Gelenler</p>
              <p className="text-xl font-bold">{segmentStats?.segments.repeatGuests || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Segments */}
      <div className="card p-4">
        <div className="flex flex-wrap gap-2">
          {segments.map((seg) => (
            <button
              key={seg.value}
              onClick={() => setSegment(seg.value)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                segment === seg.value
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {seg.label}
              {seg.count !== undefined && (
                <span className="ml-2 opacity-70">({seg.count})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="İsim, e-posta veya telefon ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
      </div>

      {/* Guest List */}
      <div className="card overflow-hidden">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Misafir</th>
                <th>İletişim</th>
                <th>Ziyaret</th>
                <th>Toplam Harcama</th>
                <th>Segment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                  </td>
                </tr>
              ) : guests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-gray-500">
                    Misafir bulunamadı
                  </td>
                </tr>
              ) : (
                guests.map((guest) => (
                  <tr key={guest.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center font-medium text-gray-600">
                          {guest.firstName?.[0]}
                          {guest.lastName?.[0]}
                        </div>
                        <div>
                          <div className="font-medium">
                            {guest.firstName} {guest.lastName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="text-sm">{guest.email}</div>
                      <div className="text-sm text-gray-500">{guest.phone}</div>
                    </td>
                    <td>
                      <div className="font-medium">{guest.visitCount} kez</div>
                    </td>
                    <td className="font-medium">{formatCurrency(guest.totalSpent)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {guest.isOtaGuest && <span className="badge-blue">OTA</span>}
                        {guest.convertedToDirect && (
                          <span className="badge-green">Dönüşüm</span>
                        )}
                        {guest.visitCount > 1 && <span className="badge-yellow">Tekrar</span>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
