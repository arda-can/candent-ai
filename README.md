# Candent AI — Diş Hekimleri İçin Yapay Zeka Destekli Röntgen Analiz Sistemi

## Proje Özeti

Candent AI, diş hekimlerinin panoramik röntgen görüntülerini yapay zeka ile analiz etmesini sağlayan uçtan uca bir SaaS platformudur. Sistem; web uygulaması, mobil uygulama, REST API backend ve YOLO tabanlı AI engine olmak üzere 4 ana bileşenden oluşur.

![Analiz sonucu: FDI diş numaralandırma ve patoloji tespitleri](docs/ekranlar/02-analiz-sonucu.png)

| Hekim paneli | Hasta listesi |
|---|---|
| ![Panel](docs/ekranlar/03-panel.png) | ![Hastalar](docs/ekranlar/04-hastalar.png) |

<details>
<summary>Tanıtım sayfası</summary>

![Tanıtım sayfası](docs/ekranlar/01-landing.png)

</details>

> Ekran görüntülerindeki hasta adları ve hesap tamamen kurgusaldır. Röntgen görüntüsü herkese açık, anonimleştirilmiş [DENTEX](https://huggingface.co/datasets/ibrahimhamamci/DENTEX) veri setinden alınmıştır (`train_507`).

**Tespit Edilen Hastalıklar:**
- Çürük (Caries)
- Derin Çürük (Deep Caries)
- Periapical Lezyon (Lesion)
- Gömülü Diş (Impacted Tooth)

---

## Mimari

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Web (React) │────▶│   FastAPI     │────▶│  PostgreSQL  │
│  Vite + TS   │     │  Backend     │     │  DentexDB    │
└──────────────┘     └──────┬───────┘     └──────────────┘
                            │
┌──────────────┐            │
│ Mobil (Expo) │────────────┘
│  React Native│                  ┌──────────────┐
└──────────────┘                  │  YOLO v11    │
                                  │  AI Engine   │
                                  └──────────────┘
```

---

## Kurulum

### Gereksinimler

- Python 3.10+
- Node.js 18+
- PostgreSQL 14+
- Expo CLI (`npm install -g expo-cli`)

### 1. Veritabanı

```bash
# PostgreSQL'de DentexDB veritabanını oluşturun
createdb DentexDB

# Tabloları oluşturun (opsiyonel — SQLAlchemy create_all otomatik yapar)
psql -d DentexDB -f Bitirme/SQL/init_db.sql
```

### 2. Backend (FastAPI)

```bash
cd Web/api-example

# Ortam değişkenleri: şablonu kopyalayıp doldurun
cp .env.example .env

# Sanal ortam
python -m venv .venv
.venv\Scripts\activate  # Windows
# source .venv/bin/activate  # macOS/Linux

# Bağımlılıklar
pip install -r requirements.txt

# Sunucuyu başlat
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Backend http://localhost:8000 adresinde çalışır. Swagger UI: http://localhost:8000/docs

### 3. Web Frontend (React + Vite)

```bash
cd Web

# Bağımlılıklar
npm install

# .env dosyasını düzenleyin (gerekirse)
# VITE_API_URL=http://localhost:8000/api
# VITE_API_BASE=http://localhost:8000

# Geliştirme sunucusu
npm run dev
```

Web uygulama http://localhost:5173 adresinde açılır.

### 4. Mobil Uygulama (Expo)

```bash
cd Mobil

# Bağımlılıklar
npm install

# Expo sunucusu
npx expo start
```

Expo Go uygulaması ile QR kodu tarayarak mobil cihazda test edin.

> **Not:** Mobil uygulamanın backend'e erişebilmesi için `services/api.ts` ve `context/AuthContext.tsx` dosyalarındaki IP adresini bilgisayarınızın local IP'si ile güncelleyin.

---

## Veritabanı Şeması

| Tablo           | Açıklama                                   |
|-----------------|---------------------------------------------|
| `users`         | Doktor ve admin kullanıcıları               |
| `patients`      | Hastalara ait demografik bilgiler           |
| `xrays`         | Yüklenen röntgen görüntüleri                |
| `analyses`      | AI analiz sonuçları ve hekim notları        |
| `tooth_findings`| Diş bazlı detaylı bulgular (FDI numaralı)  |
| `appointments`  | Randevu kayıtları                           |

---

## API Dokümantasyonu

FastAPI otomatik olarak interaktif API dokümantasyonu üretir. Backend çalışırken aşağıdaki adreslerden erişebilirsiniz:

| Arayüz | URL | Açıklama |
|--------|-----|----------|
| **Swagger UI** | [http://localhost:8000/docs](http://localhost:8000/docs) | İnteraktif test arayüzü — endpoint’leri doğrudan tarayıcıdan çağırabilirsiniz |
| **ReDoc** | [http://localhost:8000/redoc](http://localhost:8000/redoc) | Okunabilir referans dokümantasyonu |
| **OpenAPI JSON** | [http://localhost:8000/openapi.json](http://localhost:8000/openapi.json) | Makine tarafından okunabilir şema (Postman import için) |

### Swagger UI’da Kimlik Doğrulama

1. `/docs` adresini açın
2. Önce **POST /api/login** endpoint’ini çalıştırın → dönen `token` değerini kopyalayın
3. Sayfanın sağ üstündeki **Authorize** 🔒 butonuna tıklayın
4. `Bearer <token>` formatında yapıştırın
5. Artık tüm korumalı endpoint’leri test edebilirsiniz

### Postman’a Aktarma

Postman → Import → Link → `http://localhost:8000/openapi.json` yapıştırın. Tüm 31 endpoint otomatik olarak Postman collection’a aktarılır.

---

## API Endpoints (31 Endpoint)

### Kimlik Doğrulama & E-posta (6 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/api/register` | — | Yeni kullanıcı kaydı + doğrulama e-postası gönderir |
| POST | `/api/login` | — | Giriş + JWT token döner |
| POST | `/api/auth/password-reset-request` | — | Şifre sıfırlama e-postası gönderir |
| POST | `/api/auth/reset-password` | — | Token ile şifre güncelleme |
| POST | `/api/auth/verify-email` | — | E-posta doğrulama token’ı ile hesap onayı |
| POST | `/api/auth/resend-verification` | — | Doğrulama e-postasını tekrar gönderir |

### Kullanıcı Profili (4 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/api/user/profile` | Bearer | Profil bilgilerini getir |
| PUT | `/api/user/profile` | Bearer | Profil güncelle (ad, TC, telefon, klinik) |
| POST | `/api/user/profile/upload-image` | Bearer | Profil fotoğrafı yükle (max 5MB) |
| POST | `/api/user/change-password` | Bearer | Şifre değiştir |

### AI Analiz (5 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/api/analyze` | Bearer | Röntgen yükle + YOLO AI analizi çalıştır |
| POST | `/api/save-analysis` | Bearer | Analiz sonucunu veritabanına kaydet |
| GET | `/api/analysis-detail` | Bearer | Analiz detayı (bulgular, görüntü, notlar) |
| POST | `/api/update-notes` | Bearer | Hekim notlarını güncelle |
| DELETE | `/api/analyses/{id}` | Bearer | Analiz sil |

### Hasta Yönetimi (3 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/api/patients` | Bearer | Hasta listesi (sayfalama, arama) |
| DELETE | `/api/patients/{id}` | Bearer | Hasta sil (cascade — röntgen + analiz dahil) |
| DELETE | `/api/xrays/{id}` | Bearer | Röntgen sil |

### Randevu Yönetimi (4 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/api/appointments` | Bearer | Randevuları listele |
| POST | `/api/appointments` | Bearer | Yeni randevu oluştur |
| PUT | `/api/appointments/{id}` | Bearer | Randevu güncelle |
| DELETE | `/api/appointments/{id}` | Bearer | Randevu sil |

### Dashboard & İstatistik (3 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/api/stats` | Bearer | Kullanıcı istatistikleri (toplam analiz, bugün, hasta sayısı) |
| GET | `/api/dashboard-stats` | Bearer | Haftalık grafik + hastalık dağılımı verileri |
| GET | `/api/recent-analyses` | Bearer | Son 10 analiz (dashboard tablosu) |

### Plan & Abonelik (2 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/api/plans` | — | Mevcut plan paketleri (Standart, Pro) |
| POST | `/api/activate-plan` | Bearer | Plan yükseltme |

### Admin Paneli (4 endpoint)
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/api/admin/stats` | Admin | Genel istatistikler (kullanıcı, analiz sayıları) |
| GET | `/api/admin/users` | Admin | Tüm kullanıcıları listele |
| PATCH | `/api/admin/users/{id}` | Admin | Kullanıcı rol/durum güncelle |
| DELETE | `/api/admin/users/{id}` | Admin | Kullanıcı sil |

> **Not:** `Auth` sütunundaki `Bearer` = `Authorization: Bearer <JWT_TOKEN>` header’ı gerektirir. `Admin` = Ayrıca `role: admin` yetkisi gerektirir.

---

## Güvenlik

- **Kimlik Doğrulama:** JWT Bearer token (24 saat geçerli)
- **Şifre Hashleme:** bcrypt (12 tur) + HMAC-SHA256 pepper; eski SHA-256 kayıtları için geriye dönük doğrulama, sabit süreli karşılaştırma
- **OTP ve tuz:** `secrets` modülü ile kriptografik olarak güvenli üretim
- **JWT:** `JWT_SECRET` en az 32 karakter değilse sunucu başlamaz
- **Brute-force Koruma:** Kademeli kilitlenme (3. denemede 3s, 5. denemede 60s, üssel artış)
- **XSS Koruması:** HTML entity encoding ile input sanitization
- **CORS:** Belirli origin listesi (wildcard yok)
- **Mobil Token:** expo-secure-store ile şifreli depolama

---

## Teknoloji Yığını

| Katman | Teknoloji |
|--------|-----------|
| Web Frontend | React 18, TypeScript, Vite, TailwindCSS, Recharts |
| Mobil | Expo SDK 54, React Native, expo-router v6 |
| Backend | FastAPI, SQLAlchemy, Uvicorn |
| Veritabanı | PostgreSQL 14+ |
| AI Engine | YOLO v11 (Ultralytics), OpenCV |
| Güvenlik | PyJWT, bcrypt, HMAC pepper |

---

## Proje Yapısı

```
Bitirme/
├── Web/
│   ├── api-example/     # FastAPI backend
│   │   ├── main.py      # API endpoints
│   │   ├── models.py    # SQLAlchemy ORM modelleri
│   │   ├── database.py  # DB bağlantısı
│   │   └── security.py  # Şifreleme + JWT
│   ├── src/             # React frontend
│   │   ├── pages/       # Sayfa bileşenleri
│   │   ├── components/  # Ortak bileşenler
│   │   ├── context/     # Auth & Notification context
│   │   └── utils/       # API client
│   └── .env             # Ortam değişkenleri
├── Mobil/               # Expo React Native
│   ├── app/             # Expo Router sayfaları
│   ├── components/      # Ortak bileşenler
│   ├── context/         # Auth context
│   └── services/        # API client
├── Yolo/                # AI engine
│   ├── ai_engine.py     # Analiz fonksiyonları
│   ├── best.pt          # Hastalık modeli
│   └── toothid_best.pt  # Diş tanıma modeli
└── SQL/
    └── init_db.sql      # Veritabanı şeması
```
