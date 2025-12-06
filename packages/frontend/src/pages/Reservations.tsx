import { useState, useEffect } from 'react'
import { reservationsApi } from '../services/api'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'
import { Search, Filter, Calendar, ChevronLeft, ChevronRight } from 'lucide-react'

interface Reservation {
  id: string
  checkIn: string
  checkOut: string
  nights: number
  guestName: string
  guestEmail: string
  roomType?: { name: string }
  channel: { name: string; isOta: boolean }
  totalAmount: number
  netAmount: number
  status: string
}

export default function Reservations() {
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 })
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [channelFilter, setChannelFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    loadReservations()
  }, [pagination.page, channelFilter, statusFilter])

  const loadReservations = async () => {
    setIsLoading(true)
    try {
      const res = await reservationsApi.list({
        page: pagination.page,
        limit: 20,
        ...(channelFilter && { channelId: channelFilter }),
        ...(statusFilter && { status: statusFilter }),
      })
      setReservations(res.data.data)
      setPagination(res.data.pagination)
    } catch (error) {
      console.error('Failed to load reservations:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; class: string }> = {
      CONFIRMED: { label: 'Onaylandı', class: 'badge-blue' },
      CHECKED_IN: { label: 'Giriş Yapıldı', class: 'badge-green' },
      CHECKED_OUT: { label: 'Çıkış Yapıldı', class: 'badge-gray' },
      CANCELLED: { label: 'İptal', class: 'badge-red' },
      NO_SHOW: { label: 'Gelmedi', class: 'badge-yellow' },
    }
    const config = statusConfig[status] || { label: status, class: 'badge-gray' }
    return <span className={config.class}>{config.label}</span>
  }

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Rezervasyonlar</h1>
          <p className="text-gray-500">Tüm rezervasyonlarınızı görüntüleyin</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Misafir adı veya e-posta ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input w-full md:w-48"
          >
            <option value="">Tüm Durumlar</option>
            <option value="CONFIRMED">Onaylandı</option>
            <option value="CHECKED_IN">Giriş Yapıldı</option>
            <option value="CHECKED_OUT">Çıkış Yapıldı</option>
            <option value="CANCELLED">İptal</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Misafir</th>
                <th>Tarih</th>
                <th>Oda Tipi</th>
                <th>Kanal</th>
                <th>Tutar</th>
                <th>Net</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-500">
                    Rezervasyon bulunamadı
                  </td>
                </tr>
              ) : (
                reservations.map((reservation) => (
                  <tr key={reservation.id}>
                    <td>
                      <div>
                        <div className="font-medium">{reservation.guestName}</div>
                        <div className="text-xs text-gray-500">{reservation.guestEmail}</div>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span>
                          {format(new Date(reservation.checkIn), 'd MMM', { locale: tr })} -{' '}
                          {format(new Date(reservation.checkOut), 'd MMM', { locale: tr })}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">{reservation.nights} gece</div>
                    </td>
                    <td>{reservation.roomType?.name || '-'}</td>
                    <td>
                      <span
                        className={`badge ${
                          reservation.channel.isOta ? 'badge-blue' : 'badge-green'
                        }`}
                      >
                        {reservation.channel.name}
                      </span>
                    </td>
                    <td className="font-medium">{formatCurrency(reservation.totalAmount)}</td>
                    <td className="text-green-600 font-medium">
                      {formatCurrency(reservation.netAmount)}
                    </td>
                    <td>{getStatusBadge(reservation.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Toplam {pagination.total} rezervasyon
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                disabled={pagination.page === 1}
                className="btn-secondary px-3 py-1 disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm">
                Sayfa {pagination.page} / {pagination.totalPages}
              </span>
              <button
                onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                disabled={pagination.page === pagination.totalPages}
                className="btn-secondary px-3 py-1 disabled:opacity-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
