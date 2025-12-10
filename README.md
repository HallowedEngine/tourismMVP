# Tourism MVP - Otel Gelir Yönetimi Sistemi

Orta segment oteller (30-120 oda) için RMS/CRM hibrit ürün MVP'si.
Türkiye pazarı için özelleştirilmiş: KDV, KVKK, Türk tatilleri.

## Hedef

"Doluluk aynı kalırken daha fazla net kâr" sağlayan küçük bir gelir motoru.

## Ana Özellikler

### 1. OTA'dan Direkt Kanala Dönüşüm
- Son 24 ay OTA misafirlerini segmentleme
- Çıkış sonrası otomatik e-posta kampanyaları
- Kampanya kodu ile dönüşüm takibi
- KVKK uyumlu izin yönetimi

### 2. RMS-lite (Kural Tabanlı Fiyat Önerileri)
- Doluluk bazlı dinamik fiyat önerileri
- Özel gün işaretleme (Ramazan/Kurban Bayramı, 23 Nisan, 19 Mayıs vb.)
- Kabul/red takibi ile öğrenen sistem

### 3. Gelir Dashboard'u
- Doluluk, ADR, RevPAR metrikleri
- Kanal bazlı gelir dağılımı (TL)
- OTA komisyon etkisi analizi
- KDV hesaplaması

## Teknoloji Stack

- **Backend**: Node.js, TypeScript, Express, Prisma
- **Frontend**: React, TypeScript, Vite, Tailwind CSS
- **Database**: SQLite (geliştirme için, production'da PostgreSQL'e geçilebilir)
- **Charts**: Recharts

---

## Kurulum (Windows/Mac/Linux)

### Gereksinimler
- Node.js 18+ (https://nodejs.org adresinden indir)
- Git (https://git-scm.com adresinden indir)
- VS Code (önerilen) (https://code.visualstudio.com)

### Adım Adım Kurulum

#### 1. Projeyi klonla
```bash
git clone https://github.com/HallowedEngine/tourismMVP.git
cd tourismMVP
```

#### 2. Bağımlılıkları yükle
```bash
npm install
```

#### 3. Backend için .env dosyasını oluştur

**Windows (PowerShell):**
```powershell
copy packages\backend\.env.example packages\backend\.env
```

**Mac/Linux:**
```bash
cp packages/backend/.env.example packages/backend/.env
```

#### 4. Veritabanını oluştur ve migrate et
```bash
npm run db:migrate
```

#### 5. Demo verileri yükle
```bash
npm run db:seed
```

#### 6. Uygulamayı başlat
```bash
npm run dev
```

Bu komut hem backend hem frontend'i başlatır:
- Backend: http://localhost:3001
- Frontend: http://localhost:5173

#### 7. Tarayıcıda aç
http://localhost:5173 adresini tarayıcınızda açın.

### Demo Giriş Bilgileri
- **E-posta:** demo@grandtaksim.com.tr
- **Şifre:** demo123

---

## VS Code ile Geliştirme

### Önerilen Eklentiler
- ESLint
- Prettier
- Tailwind CSS IntelliSense
- Prisma

### Veritabanını Görüntüleme
```bash
npx prisma studio
```
Bu komut http://localhost:5555 adresinde veritabanı arayüzünü açar.

### Yeni Migration Oluşturma
Schema değişikliği yaptıktan sonra:
```bash
cd packages/backend
npx prisma migrate dev --name aciklama
```

---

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

---

## Proje Yapısı

```
tourismMVP/
├── packages/
│   ├── backend/
│   │   ├── src/
│   │   │   ├── routes/      # API endpoint'leri
│   │   │   ├── services/    # İş mantığı
│   │   │   ├── middleware/  # Auth, error handling
│   │   │   └── utils/       # Yardımcı fonksiyonlar
│   │   └── prisma/
│   │       ├── schema.prisma  # Veritabanı şeması
│   │       └── seed.ts        # Demo veriler
│   └── frontend/
│       └── src/
│           ├── components/  # Paylaşılan bileşenler
│           ├── pages/       # Sayfa bileşenleri
│           ├── services/    # API çağrıları
│           └── context/     # React context
└── package.json
```

---

## Sorun Giderme

### "npm install" hata veriyor
```bash
npm install --legacy-peer-deps
```

### Veritabanı hatası
```bash
# Veritabanını sıfırla
cd packages/backend
rm -f prisma/dev.db
npx prisma migrate dev
npm run db:seed
```

### Port kullanımda hatası
Backend veya frontend zaten çalışıyor olabilir. Terminali kapatıp tekrar açın veya:
```bash
# Windows
netstat -ano | findstr :3001
taskkill /PID <PID_NUMARASI> /F

# Mac/Linux
lsof -i :3001
kill -9 <PID>
```

---

## Lisans

MIT
