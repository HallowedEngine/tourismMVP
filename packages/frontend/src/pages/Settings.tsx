import { useState, useEffect } from 'react'
import { hotelApi } from '../services/api'
import { Save, Hotel, Sliders, Link, AlertCircle, Building2, FileText } from 'lucide-react'

interface HotelSettings {
  id: string
  name: string
  totalRooms: number
  email: string
  phone: string
  whatsappNumber: string
  address: string
  district: string
  city: string
  postalCode: string
  // Türkiye vergi bilgileri
  taxOffice: string
  taxNumber: string
  vatRate: number
  // Fiyatlandırma
  minPrice: number
  maxPrice: number
  pricingMode: 'CONSERVATIVE' | 'NORMAL' | 'AGGRESSIVE'
  // Direkt rezervasyon
  directBookingUrl: string
  directBookingPhone: string
  directBookingEmail: string
}

export default function Settings() {
  const [settings, setSettings] = useState<HotelSettings | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    setIsLoading(true)
    try {
      const res = await hotelApi.getCurrent()
      setSettings(res.data)
    } catch (error) {
      console.error('Failed to load settings:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    if (!settings) return

    setIsSaving(true)
    setSaveSuccess(false)

    try {
      await hotelApi.update(settings)
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (error) {
      console.error('Failed to save settings:', error)
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="text-center py-8 text-gray-500">Ayarlar yüklenemedi</div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ayarlar</h1>
          <p className="text-gray-500">Otel bilgilerinizi ve tercihlerinizi yönetin</p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="btn-primary"
        >
          {isSaving ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              Kaydediliyor...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Kaydet
            </>
          )}
        </button>
      </div>

      {/* Success Message */}
      {saveSuccess && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-green-700 flex items-center gap-2">
          <Save className="w-5 h-5" />
          Ayarlar başarıyla kaydedildi
        </div>
      )}

      {/* Hotel Info */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
            <Hotel className="w-5 h-5 text-primary-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">Otel Bilgileri</h2>
            <p className="text-sm text-gray-500">Temel otel bilgileriniz</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Otel Adı</label>
            <input
              type="text"
              value={settings.name}
              onChange={(e) => setSettings({ ...settings, name: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Toplam Oda Sayısı</label>
            <input
              type="number"
              value={settings.totalRooms}
              onChange={(e) =>
                setSettings({ ...settings, totalRooms: Number(e.target.value) })
              }
              className="input"
            />
          </div>
          <div>
            <label className="label">E-posta</label>
            <input
              type="email"
              value={settings.email || ''}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="input"
            />
          </div>
          <div>
            <label className="label">Telefon</label>
            <input
              type="tel"
              value={settings.phone || ''}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="input"
              placeholder="+90 212 555 1234"
            />
          </div>
          <div>
            <label className="label">WhatsApp Numarası</label>
            <input
              type="tel"
              value={settings.whatsappNumber || ''}
              onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
              className="input"
              placeholder="+90 532 555 1234"
            />
          </div>
          <div>
            <label className="label">İlçe</label>
            <input
              type="text"
              value={settings.district || ''}
              onChange={(e) => setSettings({ ...settings, district: e.target.value })}
              className="input"
              placeholder="Beyoğlu"
            />
          </div>
          <div>
            <label className="label">Şehir</label>
            <input
              type="text"
              value={settings.city || ''}
              onChange={(e) => setSettings({ ...settings, city: e.target.value })}
              className="input"
              placeholder="İstanbul"
            />
          </div>
          <div>
            <label className="label">Posta Kodu</label>
            <input
              type="text"
              value={settings.postalCode || ''}
              onChange={(e) => setSettings({ ...settings, postalCode: e.target.value })}
              className="input"
              placeholder="34430"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">Adres</label>
            <input
              type="text"
              value={settings.address || ''}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="input"
              placeholder="Örnek Mah. Otel Cad. No: 123"
            />
          </div>
        </div>
      </div>

      {/* Tax Information - Turkey Specific */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">Vergi Bilgileri</h2>
            <p className="text-sm text-gray-500">Türkiye vergi mevzuatı için gerekli bilgiler</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label">Vergi Dairesi</label>
            <input
              type="text"
              value={settings.taxOffice || ''}
              onChange={(e) => setSettings({ ...settings, taxOffice: e.target.value })}
              className="input"
              placeholder="Beyoğlu VD"
            />
          </div>
          <div>
            <label className="label">Vergi Numarası</label>
            <input
              type="text"
              value={settings.taxNumber || ''}
              onChange={(e) => setSettings({ ...settings, taxNumber: e.target.value })}
              className="input"
              placeholder="1234567890"
            />
          </div>
          <div>
            <label className="label">KDV Oranı (%)</label>
            <input
              type="number"
              step="0.01"
              value={(settings.vatRate || 0.10) * 100}
              onChange={(e) =>
                setSettings({ ...settings, vatRate: Number(e.target.value) / 100 })
              }
              className="input"
              placeholder="10"
            />
          </div>
        </div>

        <div className="mt-4 p-4 bg-purple-50 rounded-lg">
          <p className="text-sm text-purple-700">
            <strong>Not:</strong> Konaklama hizmetleri için KDV oranı %10'dur.
            Bu bilgiler e-fatura ve KDV beyannamesi için kullanılır.
          </p>
        </div>
      </div>

      {/* Pricing Settings */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
            <Sliders className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">Fiyatlandırma Ayarları</h2>
            <p className="text-sm text-gray-500">RMS-lite fiyat öneri ayarları</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label">Minimum Fiyat (TL)</label>
            <input
              type="number"
              value={settings.minPrice || ''}
              onChange={(e) =>
                setSettings({ ...settings, minPrice: Number(e.target.value) })
              }
              className="input"
              placeholder="800"
            />
          </div>
          <div>
            <label className="label">Maksimum Fiyat (TL)</label>
            <input
              type="number"
              value={settings.maxPrice || ''}
              onChange={(e) =>
                setSettings({ ...settings, maxPrice: Number(e.target.value) })
              }
              className="input"
              placeholder="3000"
            />
          </div>
          <div>
            <label className="label">Fiyatlandırma Modu</label>
            <select
              value={settings.pricingMode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  pricingMode: e.target.value as HotelSettings['pricingMode'],
                })
              }
              className="input"
            >
              <option value="CONSERVATIVE">Korumacı</option>
              <option value="NORMAL">Normal</option>
              <option value="AGGRESSIVE">Agresif</option>
            </select>
          </div>
        </div>

        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <h4 className="text-sm font-medium text-gray-700 mb-2">Mod Açıklamaları:</h4>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>
              <strong>Korumacı:</strong> Küçük fiyat değişiklikleri, daha az risk
            </li>
            <li>
              <strong>Normal:</strong> Dengeli yaklaşım, orta seviye değişiklikler
            </li>
            <li>
              <strong>Agresif:</strong> Büyük fiyat değişiklikleri, maksimum gelir odaklı
            </li>
          </ul>
        </div>
      </div>

      {/* Direct Booking Settings */}
      <div className="card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
            <Link className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">Direkt Rezervasyon Kanalları</h2>
            <p className="text-sm text-gray-500">
              Kampanyalarda paylaşılacak direkt rezervasyon bilgileri
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="label">Rezervasyon Web Sitesi</label>
            <input
              type="url"
              value={settings.directBookingUrl || ''}
              onChange={(e) =>
                setSettings({ ...settings, directBookingUrl: e.target.value })
              }
              className="input"
              placeholder="https://oteliniz.com/rezervasyon"
            />
          </div>
          <div>
            <label className="label">Rezervasyon Telefonu</label>
            <input
              type="tel"
              value={settings.directBookingPhone || ''}
              onChange={(e) =>
                setSettings({ ...settings, directBookingPhone: e.target.value })
              }
              className="input"
              placeholder="+90 212 555 1234"
            />
          </div>
          <div>
            <label className="label">Rezervasyon E-postası</label>
            <input
              type="email"
              value={settings.directBookingEmail || ''}
              onChange={(e) =>
                setSettings({ ...settings, directBookingEmail: e.target.value })
              }
              className="input"
              placeholder="rezervasyon@oteliniz.com"
            />
          </div>
        </div>

        <div className="mt-4 p-4 bg-blue-50 rounded-lg flex gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-700">
            Bu bilgiler, OTA misafirlerine gönderilen kampanya e-postalarında kullanılır.
            Misafirlerin sizinle doğrudan iletişime geçebilmesi için güncel tutun.
          </p>
        </div>
      </div>

      {/* KVKK Notice */}
      <div className="card p-6 bg-gray-50">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-gray-200 rounded-lg flex items-center justify-center">
            <Building2 className="w-5 h-5 text-gray-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">KVKK Uyumluluğu</h2>
            <p className="text-sm text-gray-500">Kişisel verilerin korunması hakkında bilgi</p>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          Bu sistem, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında
          misafir verilerini işlemektedir. Kampanya gönderimleri için misafirlerden
          açık rıza alınması gerekmektedir. E-posta, SMS ve WhatsApp izinleri
          misafir kayıtlarında ayrı ayrı saklanmaktadır.
        </p>
      </div>
    </div>
  )
}
