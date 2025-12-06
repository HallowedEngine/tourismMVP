# Tourism MVP - Otel Gelir Yönetimi Sistemi

Orta segment oteller (30-120 oda) için RMS/CRM hibrit ürün MVP'si.

## Hedef

"Doluluk aynı kalırken daha fazla net kâr" sağlayan küçük bir gelir motoru.

## Ana Özellikler

### 1. OTA'dan Direkt Kanala Dönüşüm
- Son 24 ay OTA misafirlerini segmentleme
- Çıkış sonrası otomatik e-posta kampanyaları
- Kampanya kodu ile dönüşüm takibi

### 2. RMS-lite (Kural Tabanlı Fiyat Önerileri)
- Doluluk bazlı dinamik fiyat önerileri
- Özel gün işaretleme (bayram, etkinlik)
- Kabul/red takibi ile öğrenen sistem

### 3. Gelir Dashboard'u
- Doluluk, ADR, RevPAR metrikleri
- Kanal bazlı gelir dağılımı
- OTA komisyon etkisi analizi

## Teknoloji Stack

- **Backend**: Node.js, TypeScript, Express, Prisma
- **Frontend**: React, TypeScript, Vite, Tailwind CSS
- **Database**: PostgreSQL
- **Charts**: Recharts

## Kurulum

### Gereksinimler
- Node.js 18+
- PostgreSQL 14+

### Adımlar

1. Bağımlılıkları yükle:
\`\`\`bash
npm install
\`\`\`

2. Backend için environment dosyasını oluştur:
\`\`\`bash
cp packages/backend/.env.example packages/backend/.env
# .env dosyasını düzenle (DATABASE_URL vs.)
\`\`\`

3. Database'i oluştur ve migrate et:
\`\`\`bash
npm run db:migrate
\`\`\`

4. Demo verileri yükle:
\`\`\`bash
npm run db:seed
\`\`\`

5. Geliştirme sunucularını başlat:
\`\`\`bash
npm run dev
\`\`\`

- Backend: http://localhost:3001
- Frontend: http://localhost:5173

### Demo Giriş
- E-posta: demo@demohotel.com
- Şifre: demo123

## API Endpoints

### Authentication
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me

### Dashboard
- GET /api/dashboard/summary
- GET /api/dashboard/occupancy
- GET /api/dashboard/channels
- GET /api/dashboard/kpis

### Guests
- GET /api/guests
- GET /api/guests/segments/ota-last-24m
- GET /api/guests/stats/segments

### Campaigns
- GET /api/campaigns
- POST /api/campaigns
- POST /api/campaigns/:id/send

### Pricing
- GET /api/pricing/suggestions
- POST /api/pricing/generate
- POST /api/pricing/suggestions/:id/accept
- GET /api/pricing/calendar

### Import
- POST /api/import/reservations (file upload)
- GET /api/import/template

## Proje Yapısı

\`\`\`
tourismMVP/
├── packages/
│   ├── backend/
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── middleware/
│   │   │   └── utils/
│   │   └── prisma/
│   │       └── schema.prisma
│   └── frontend/
│       └── src/
│           ├── components/
│           ├── pages/
│           ├── services/
│           └── context/
└── package.json
\`\`\`

## Öncelik Sırası

### MVP Core (Öncelik 1)
- [x] Veri modeli (Hotel, Guest, Reservation, Channel, DayStat)
- [x] CSV/Excel import
- [x] Dashboard (doluluk + ADR + kanal dağılımı)
- [x] OTA segment çıkarma
- [x] Kampanya gönderim altyapısı

### Öncelik 2
- [x] Kural tabanlı fiyat öneri motoru
- [x] Takvim görünümü + günlük öneriler
- [x] Kampanya dönüşüm takibi

### Öncelik 3 (İleride)
- [ ] Tarihsel karşılaştırmalar (geçen yıl)
- [ ] WhatsApp entegrasyonu
- [ ] PMS entegrasyonu (otomatik fiyat güncelleme)

## Lisans

MIT
