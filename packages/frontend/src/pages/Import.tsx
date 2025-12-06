import { useState, useRef } from 'react'
import { importApi } from '../services/api'
import { Upload, FileSpreadsheet, Download, Check, AlertCircle, X } from 'lucide-react'

interface ImportResult {
  message: string
  total: number
  success: number
  failed: number
  errors: { row: number; error: string }[]
}

export default function Import() {
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0]
      if (isValidFile(droppedFile)) {
        setFile(droppedFile)
        setResult(null)
      }
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setResult(null)
    }
  }

  const isValidFile = (file: File) => {
    const validTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]
    return validTypes.includes(file.type) || file.name.match(/\.(csv|xlsx|xls)$/)
  }

  const handleUpload = async () => {
    if (!file) return

    setIsUploading(true)
    setResult(null)

    try {
      const res = await importApi.uploadReservations(file)
      setResult(res.data)
    } catch (error) {
      setResult({
        message: 'İçe aktarma başarısız',
        total: 0,
        success: 0,
        failed: 1,
        errors: [{ row: 0, error: (error as Error).message }],
      })
    } finally {
      setIsUploading(false)
    }
  }

  const handleDownloadTemplate = () => {
    window.open(importApi.getTemplate(), '_blank')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Veri İçe Aktar</h1>
        <p className="text-gray-500">Rezervasyon verilerinizi CSV veya Excel formatında yükleyin</p>
      </div>

      {/* Template Download */}
      <div className="card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-gray-900">Şablon İndir</h2>
            <p className="text-sm text-gray-500 mt-1">
              Verilerinizi doğru formatta hazırlamak için şablon dosyasını indirin
            </p>
          </div>
          <button onClick={handleDownloadTemplate} className="btn-secondary">
            <Download className="w-4 h-4 mr-2" />
            Şablon İndir (.xlsx)
          </button>
        </div>
      </div>

      {/* Upload Area */}
      <div className="card p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Dosya Yükle</h2>

        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            dragActive
              ? 'border-primary-500 bg-primary-50'
              : file
              ? 'border-green-500 bg-green-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
          />

          {file ? (
            <div className="flex flex-col items-center">
              <FileSpreadsheet className="w-12 h-12 text-green-600 mb-4" />
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-gray-500">
                {(file.size / 1024).toFixed(1)} KB
              </p>
              <button
                onClick={() => {
                  setFile(null)
                  setResult(null)
                }}
                className="mt-4 text-sm text-red-600 hover:text-red-700"
              >
                Dosyayı Kaldır
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <Upload className="w-12 h-12 text-gray-400 mb-4" />
              <p className="font-medium text-gray-900">
                Dosyanızı buraya sürükleyin
              </p>
              <p className="text-sm text-gray-500 mt-1">
                veya{' '}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="text-primary-600 hover:text-primary-700 font-medium"
                >
                  dosya seçin
                </button>
              </p>
              <p className="text-xs text-gray-400 mt-4">
                Desteklenen formatlar: CSV, XLSX, XLS (max 10MB)
              </p>
            </div>
          )}
        </div>

        {/* Upload Button */}
        {file && !result && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={handleUpload}
              disabled={isUploading}
              className="btn-primary"
            >
              {isUploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  İçe aktarılıyor...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  İçe Aktar
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Result */}
      {result && (
        <div className="card p-6">
          <h2 className="font-semibold text-gray-900 mb-4">İçe Aktarma Sonucu</h2>

          <div
            className={`p-4 rounded-lg ${
              result.failed === 0 ? 'bg-green-50' : 'bg-yellow-50'
            }`}
          >
            <div className="flex items-center gap-3">
              {result.failed === 0 ? (
                <Check className="w-6 h-6 text-green-600" />
              ) : (
                <AlertCircle className="w-6 h-6 text-yellow-600" />
              )}
              <div>
                <p className="font-medium">{result.message}</p>
                <p className="text-sm text-gray-600 mt-1">
                  Toplam: {result.total} | Başarılı: {result.success} | Hatalı:{' '}
                  {result.failed}
                </p>
              </div>
            </div>
          </div>

          {/* Errors */}
          {result.errors.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Hatalar</h3>
              <div className="bg-red-50 rounded-lg p-4 max-h-48 overflow-y-auto">
                {result.errors.map((error, index) => (
                  <div key={index} className="text-sm text-red-700 mb-1">
                    <span className="font-medium">Satır {error.row}:</span> {error.error}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reset */}
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => {
                setFile(null)
                setResult(null)
              }}
              className="btn-secondary"
            >
              Yeni Dosya Yükle
            </button>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="card p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Dosya Formatı Gereksinimleri</h2>

        <div className="space-y-4 text-sm">
          <div>
            <h3 className="font-medium text-gray-900">Zorunlu Sütunlar:</h3>
            <ul className="list-disc list-inside text-gray-600 mt-1">
              <li>
                <code className="bg-gray-100 px-1 rounded">check_in</code> - Giriş tarihi
                (YYYY-MM-DD veya DD/MM/YYYY)
              </li>
              <li>
                <code className="bg-gray-100 px-1 rounded">check_out</code> - Çıkış tarihi
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-medium text-gray-900">Önerilen Sütunlar:</h3>
            <ul className="list-disc list-inside text-gray-600 mt-1">
              <li>
                <code className="bg-gray-100 px-1 rounded">guest_name</code> - Misafir adı
              </li>
              <li>
                <code className="bg-gray-100 px-1 rounded">email</code> - E-posta adresi
              </li>
              <li>
                <code className="bg-gray-100 px-1 rounded">phone</code> - Telefon numarası
              </li>
              <li>
                <code className="bg-gray-100 px-1 rounded">channel</code> - Kanal
                (Booking.com, Expedia, Direct, vb.)
              </li>
              <li>
                <code className="bg-gray-100 px-1 rounded">total_amount</code> - Toplam
                tutar
              </li>
              <li>
                <code className="bg-gray-100 px-1 rounded">room_rate</code> - Gecelik fiyat
              </li>
            </ul>
          </div>

          <div className="p-4 bg-blue-50 rounded-lg">
            <p className="text-blue-700">
              <strong>İpucu:</strong> Sistem, Türkçe ve İngilizce sütun başlıklarını otomatik
              olarak tanır. Örneğin "giris" veya "check_in" aynı anlama gelir.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
