import { useState, useEffect } from 'react'
import { campaignsApi } from '../services/api'
import { Plus, Send, Mail, Users, TrendingUp, Edit, BarChart3 } from 'lucide-react'

interface Campaign {
  id: string
  name: string
  code: string
  type: string
  segmentType: string
  subject: string
  template: string
  discountType: string
  discountValue: number
  isActive: boolean
  sentCount: number
  conversionCount: number
  createdAt: string
}

const campaignTypes: Record<string, string> = {
  POST_CHECKOUT: 'Çıkış Sonrası',
  PRE_SEASON: 'Sezon Öncesi',
  SPECIAL_OFFER: 'Özel Teklif',
  REMINDER: 'Hatırlatma',
  BIRTHDAY: 'Doğum Günü',
  LOYALTY: 'Sadakat Programı',
}

const segmentTypes: Record<string, string> = {
  ALL_GUESTS: 'Tüm Misafirler',
  OTA_GUESTS_24M: 'OTA Misafirleri (24 ay)',
  REPEAT_GUESTS: 'Tekrar Gelenler',
  HIGH_VALUE_GUESTS: 'Yüksek Değerli',
  DIRECT_BOOKERS: 'Direkt Rezervasyon',
  TURKISH_GUESTS: 'Türk Misafirler',
  FOREIGN_GUESTS: 'Yabancı Misafirler',
}

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [sendingId, setSendingId] = useState<string | null>(null)

  useEffect(() => {
    loadCampaigns()
  }, [])

  const loadCampaigns = async () => {
    setIsLoading(true)
    try {
      const res = await campaignsApi.list()
      setCampaigns(res.data)
    } catch (error) {
      console.error('Failed to load campaigns:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSend = async (id: string) => {
    if (!confirm('Bu kampanyayı hedef segmente göndermek istediğinize emin misiniz?')) return

    setSendingId(id)
    try {
      const res = await campaignsApi.send(id)
      alert(`Kampanya ${res.data.sent} misafire gönderildi!`)
      loadCampaigns()
    } catch (error) {
      alert('Kampanya gönderilirken hata oluştu')
    } finally {
      setSendingId(null)
    }
  }

  const totalSent = campaigns.reduce((sum, c) => sum + c.sentCount, 0)
  const totalConversions = campaigns.reduce((sum, c) => sum + c.conversionCount, 0)
  const avgConversionRate = totalSent > 0 ? (totalConversions / totalSent) * 100 : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Kampanyalar</h1>
          <p className="text-gray-500">OTA misafirlerini direkt kanala çekin</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="btn-primary">
          <Plus className="w-4 h-4 mr-2" />
          Yeni Kampanya
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Mail className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Aktif Kampanya</p>
              <p className="text-xl font-bold">
                {campaigns.filter((c) => c.isActive).length}
              </p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <Send className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Toplam Gönderim</p>
              <p className="text-xl font-bold">{totalSent}</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Dönüşüm</p>
              <p className="text-xl font-bold">{totalConversions}</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Dönüşüm Oranı</p>
              <p className="text-xl font-bold">%{avgConversionRate.toFixed(1)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign List */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="card p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="card p-8 text-center">
            <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">Henüz kampanya oluşturulmamış</p>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary mt-4">
              İlk Kampanyanızı Oluşturun
            </button>
          </div>
        ) : (
          campaigns.map((campaign) => (
            <div key={campaign.id} className="card p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-gray-900">{campaign.name}</h3>
                    <span
                      className={`badge ${campaign.isActive ? 'badge-green' : 'badge-gray'}`}
                    >
                      {campaign.isActive ? 'Aktif' : 'Pasif'}
                    </span>
                    <span className="badge-blue">{campaignTypes[campaign.type]}</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    Hedef: {segmentTypes[campaign.segmentType]} | Kod: {campaign.code}
                    {campaign.discountValue && (
                      <> | İndirim: %{campaign.discountValue}</>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-gray-900">{campaign.sentCount}</p>
                    <p className="text-xs text-gray-500">Gönderildi</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">
                      {campaign.conversionCount}
                    </p>
                    <p className="text-xs text-gray-500">Dönüşüm</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary-600">
                      %
                      {campaign.sentCount > 0
                        ? ((campaign.conversionCount / campaign.sentCount) * 100).toFixed(1)
                        : 0}
                    </p>
                    <p className="text-xs text-gray-500">Oran</p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedCampaign(campaign)}
                      className="btn-secondary px-3 py-2"
                      title="Düzenle"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleSend(campaign.id)}
                      disabled={sendingId === campaign.id || !campaign.isActive}
                      className="btn-primary px-3 py-2 disabled:opacity-50"
                      title="Gönder"
                    >
                      {sendingId === campaign.id ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Template Preview */}
              <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-2">E-posta Konusu:</p>
                <p className="text-sm font-medium text-gray-900">{campaign.subject}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateCampaignModal
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false)
            loadCampaigns()
          }}
        />
      )}
    </div>
  )
}

function CreateCampaignModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    type: 'POST_CHECKOUT',
    segmentType: 'OTA_GUESTS_24M',
    subject: 'Konaklamanız için teşekkür ederiz',
    template: `Merhaba {{GUEST_NAME}},

{{HOTEL_NAME}}'deki konaklamanız için teşekkür ederiz.

Bir sonraki gelişinizde doğrudan otelimiz üzerinden rezervasyon yaparsanız, {{DISCOUNT_RATE}} daha avantajlı fiyat sunuyoruz.

Rezervasyon için: {{DIRECT_CHANNEL_INFO}}
Kampanya kodunuz: {{CAMPAIGN_CODE}}

Saygılarımızla,
{{HOTEL_NAME}}`,
    discountType: 'PERCENTAGE',
    discountValue: 10,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      await campaignsApi.create(formData)
      onCreated()
    } catch (error) {
      alert('Kampanya oluşturulurken hata oluştu')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Yeni Kampanya Oluştur</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Kampanya Adı</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">Kampanya Kodu</label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) =>
                  setFormData({ ...formData, code: e.target.value.toUpperCase() })
                }
                className="input"
                placeholder="SUMMER2024"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Kampanya Tipi</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="input"
              >
                {Object.entries(campaignTypes).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Hedef Segment</label>
              <select
                value={formData.segmentType}
                onChange={(e) => setFormData({ ...formData, segmentType: e.target.value })}
                className="input"
              >
                {Object.entries(segmentTypes).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">İndirim Tipi</label>
              <select
                value={formData.discountType}
                onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                className="input"
              >
                <option value="PERCENTAGE">Yüzde (%)</option>
                <option value="FIXED_AMOUNT">Sabit Tutar (TL)</option>
              </select>
            </div>
            <div>
              <label className="label">İndirim Değeri</label>
              <input
                type="number"
                value={formData.discountValue}
                onChange={(e) =>
                  setFormData({ ...formData, discountValue: Number(e.target.value) })
                }
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label">E-posta Konusu</label>
            <input
              type="text"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              className="input"
            />
          </div>

          <div>
            <label className="label">E-posta İçeriği</label>
            <textarea
              value={formData.template}
              onChange={(e) => setFormData({ ...formData, template: e.target.value })}
              className="input h-48"
            />
            <p className="text-xs text-gray-500 mt-1">
              Kullanılabilir değişkenler: {'{{GUEST_NAME}}'}, {'{{HOTEL_NAME}}'},{' '}
              {'{{DISCOUNT_RATE}}'}, {'{{CAMPAIGN_CODE}}'}, {'{{DIRECT_CHANNEL_INFO}}'}
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              İptal
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? 'Oluşturuluyor...' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
