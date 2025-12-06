import { useState, useEffect } from 'react'
import { dashboardApi } from '../services/api'
import {
  TrendingUp,
  TrendingDown,
  Percent,
  DollarSign,
  BedDouble,
  Users,
  Mail,
  ArrowRight,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { format, subDays } from 'date-fns'
import { tr } from 'date-fns/locale'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

interface SummaryData {
  metrics: {
    totalRoomRevenue: number
    totalCommission: number
    totalNetRevenue: number
    avgOccupancy: number
    avgAdr: number
    avgRevPar: number
    directShare: number
    commissionRate: number
  }
  channelBreakdown: Record<string, { revenue: number; rooms: number; commission: number }>
  campaigns: {
    totalSent: number
    totalConversions: number
    conversionRate: number
  }
}

interface KPIData {
  today: {
    occupancy: number
    roomsSold: number
    roomsAvailable: number
    revenue: number
    adr: number
  } | null
  thisMonth: {
    avgOccupancy: number
    avgAdr: number
    avgRevPar: number
    totalRevenue: number
    totalCommission: number
    netRevenue: number
  }
  lastMonth: {
    avgOccupancy: number
    avgAdr: number
    avgRevPar: number
    totalRevenue: number
    totalCommission: number
    netRevenue: number
  }
  hotel: {
    totalRooms: number
    name: string
  }
}

function StatCard({
  title,
  value,
  change,
  icon: Icon,
  format: formatType = 'number',
}: {
  title: string
  value: number
  change?: number
  icon: any
  format?: 'number' | 'currency' | 'percent'
}) {
  const formatValue = (val: number) => {
    switch (formatType) {
      case 'currency':
        return new Intl.NumberFormat('tr-TR', {
          style: 'currency',
          currency: 'TRY',
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        }).format(val)
      case 'percent':
        return `%${val.toFixed(1)}`
      default:
        return new Intl.NumberFormat('tr-TR').format(val)
    }
  }

  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <div>
          <p className="stat-card-title">{title}</p>
          <p className="stat-card-value">{formatValue(value)}</p>
          {change !== undefined && (
            <p className={`stat-card-change ${change >= 0 ? 'positive' : 'negative'}`}>
              {change >= 0 ? (
                <TrendingUp className="w-4 h-4 inline mr-1" />
              ) : (
                <TrendingDown className="w-4 h-4 inline mr-1" />
              )}
              {change >= 0 ? '+' : ''}
              {change.toFixed(1)}% geçen aya göre
            </p>
          )}
        </div>
        <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
          <Icon className="w-6 h-6 text-primary-600" />
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('month')
  const [summary, setSummary] = useState<SummaryData | null>(null)
  const [kpis, setKPIs] = useState<KPIData | null>(null)
  const [occupancyData, setOccupancyData] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [period])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [summaryRes, kpisRes, occupancyRes] = await Promise.all([
        dashboardApi.getSummary(period),
        dashboardApi.getKPIs(),
        dashboardApi.getOccupancy(
          format(subDays(new Date(), 30), 'yyyy-MM-dd'),
          format(new Date(), 'yyyy-MM-dd')
        ),
      ])

      setSummary(summaryRes.data)
      setKPIs(kpisRes.data)
      setOccupancyData(
        occupancyRes.data.map((d: any) => ({
          ...d,
          date: format(new Date(d.date), 'd MMM', { locale: tr }),
        }))
      )
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  // Calculate changes
  const getChange = (current: number, previous: number) => {
    if (previous === 0) return 0
    return ((current - previous) / previous) * 100
  }

  const channelData = summary
    ? Object.entries(summary.channelBreakdown).map(([name, data], index) => ({
        name,
        value: data.revenue,
        color: COLORS[index % COLORS.length],
      }))
    : []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500">Otelinizin performans özeti</p>
        </div>

        <div className="flex gap-2">
          {(['today', 'week', 'month'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                period === p
                  ? 'bg-primary-600 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              {p === 'today' ? 'Bugün' : p === 'week' ? 'Son 7 Gün' : 'Son 30 Gün'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Doluluk Oranı"
          value={kpis?.thisMonth.avgOccupancy || 0}
          change={getChange(
            kpis?.thisMonth.avgOccupancy || 0,
            kpis?.lastMonth.avgOccupancy || 0
          )}
          icon={Percent}
          format="percent"
        />
        <StatCard
          title="Ortalama Oda Fiyatı (ADR)"
          value={kpis?.thisMonth.avgAdr || 0}
          change={getChange(kpis?.thisMonth.avgAdr || 0, kpis?.lastMonth.avgAdr || 0)}
          icon={DollarSign}
          format="currency"
        />
        <StatCard
          title="RevPAR"
          value={kpis?.thisMonth.avgRevPar || 0}
          change={getChange(kpis?.thisMonth.avgRevPar || 0, kpis?.lastMonth.avgRevPar || 0)}
          icon={BedDouble}
          format="currency"
        />
        <StatCard
          title="Toplam Gelir"
          value={kpis?.thisMonth.totalRevenue || 0}
          change={getChange(
            kpis?.thisMonth.totalRevenue || 0,
            kpis?.lastMonth.totalRevenue || 0
          )}
          icon={TrendingUp}
          format="currency"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Occupancy Chart */}
        <div className="lg:col-span-2 card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Doluluk & RevPAR Trendi
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={occupancyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="occupancy"
                  name="Doluluk %"
                  stroke="#3b82f6"
                  fill="#93c5fd"
                  fillOpacity={0.5}
                />
                <Area
                  type="monotone"
                  dataKey="adr"
                  name="ADR"
                  stroke="#10b981"
                  fill="#6ee7b7"
                  fillOpacity={0.3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Channel Distribution */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Kanal Dağılımı</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={channelData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {channelData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) =>
                    new Intl.NumberFormat('tr-TR', {
                      style: 'currency',
                      currency: 'TRY',
                    }).format(value)
                  }
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Commission Impact */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Komisyon Etkisi</h3>
            <span className="badge-red">OTA Maliyeti</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-500">Brüt Gelir</span>
              <span className="font-medium">
                {new Intl.NumberFormat('tr-TR', {
                  style: 'currency',
                  currency: 'TRY',
                }).format(summary?.metrics.totalRoomRevenue || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">OTA Komisyonları</span>
              <span className="font-medium text-red-600">
                -
                {new Intl.NumberFormat('tr-TR', {
                  style: 'currency',
                  currency: 'TRY',
                }).format(summary?.metrics.totalCommission || 0)}
              </span>
            </div>
            <hr />
            <div className="flex justify-between">
              <span className="text-gray-700 font-medium">Net Gelir</span>
              <span className="font-bold text-green-600">
                {new Intl.NumberFormat('tr-TR', {
                  style: 'currency',
                  currency: 'TRY',
                }).format(summary?.metrics.totalNetRevenue || 0)}
              </span>
            </div>
            <div className="mt-4 p-3 bg-amber-50 rounded-lg">
              <p className="text-sm text-amber-800">
                Komisyon oranı: <strong>%{(summary?.metrics.commissionRate || 0).toFixed(1)}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Direct Channel Share */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Direkt Kanal Payı</h3>
            <span className="badge-green">Hedef: %30</span>
          </div>
          <div className="mb-4">
            <div className="flex justify-between mb-2">
              <span className="text-gray-500">Mevcut</span>
              <span className="font-bold text-2xl">
                %{(summary?.metrics.directShare || 0).toFixed(1)}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-green-500 h-3 rounded-full transition-all"
                style={{ width: `${Math.min(summary?.metrics.directShare || 0, 100)}%` }}
              />
            </div>
          </div>
          <p className="text-sm text-gray-500">
            Direkt kanal payını artırarak komisyon maliyetlerinizi azaltabilirsiniz.
          </p>
        </div>

        {/* Campaign Stats */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Kampanya Performansı</h3>
            <Mail className="w-5 h-5 text-gray-400" />
          </div>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-500">Gönderilen</span>
              <span className="font-medium">{summary?.campaigns.totalSent || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Dönüşüm</span>
              <span className="font-medium text-green-600">
                {summary?.campaigns.totalConversions || 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Dönüşüm Oranı</span>
              <span className="font-bold">
                %{(summary?.campaigns.conversionRate || 0).toFixed(1)}
              </span>
            </div>
          </div>
          <a
            href="/campaigns"
            className="mt-4 flex items-center justify-center gap-2 text-primary-600 hover:text-primary-700 text-sm font-medium"
          >
            Kampanyaları Yönet
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  )
}
