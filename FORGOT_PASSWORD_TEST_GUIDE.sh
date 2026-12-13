#!/usr/bin/env bash

# Şifre Sıfırlama Sistemi - Entegrasyon Testi
# OTP-Tabanlı Şifre Sıfırlama Akışı (Mobil & Web)

echo "════════════════════════════════════════════════════════════════"
echo "ArDent AI - OTP-Tabanlı Şifre Sıfırlama Sistemi Testi"
echo "════════════════════════════════════════════════════════════════"
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

API_BASE="http://127.0.0.1:8000"
TEST_EMAIL="test-doctor-pwd@ardentai.test"

echo -e "${BLUE}📋 TEST SENARYOSU:${NC}"
echo "1. E-posta ile OTP kodu isteme"
echo "2. OTP kodunu doğrulama"
echo "3. Yeni şifre ile sıfırlama"
echo "4. Yeni şifre ile giriş yapma"
echo ""

# ─── STEP 1: Şifre Sıfırlama Talebini Başlat ───
echo -e "${YELLOW}[STEP 1/4]${NC} Şifre sıfırlama talebini başlat..."
echo "Request: POST /api/auth/forgot-password"
echo "Body: {\"email\": \"$TEST_EMAIL\"}"

RESPONSE1=$(curl -s -X POST "$API_BASE/api/auth/forgot-password" \
  -H "Content-Type: application/json" \
  -d "{\"email\": \"$TEST_EMAIL\"}")

echo "Response: $RESPONSE1"

if echo "$RESPONSE1" | grep -q '"status":"success"'; then
  echo -e "${GREEN}✓ BAŞARILI: OTP kodu e-posta adresine gönderildi${NC}"
else
  echo -e "${RED}✗ HATA: OTP kodu gönderilemedi${NC}"
  exit 1
fi

echo ""

# Note: In a real test, we would retrieve the OTP from the email or database
# For testing purposes, we'll extract from database if needed
echo -e "${YELLOW}[STEP 2/4]${NC} OTP kodunu doğrula..."
echo "Note: OTP kodu e-posta adresine gönderilmiştir"
echo "Gerçek test için:"
echo "  1. Veritabanındaki PasswordReset tablosundan kodu alın"
echo "  2. Aşağıdaki kodu kullanarak doğrulayın:"
echo ""
echo "  curl -X POST \"$API_BASE/api/auth/verify-otp\" \\"
echo "    -H \"Content-Type: application/json\" \\"
echo "    -d '{\"email\": \"$TEST_EMAIL\", \"otp_code\": \"123456\"}'"
echo ""

# ─── STEP 3: Yeni Şifre Belirle ───
echo -e "${YELLOW}[STEP 3/4]${NC} OTP ile şifreyi sıfırla..."
echo "Request: POST /api/auth/reset-password-otp"
echo "Body: {\"email\": \"$TEST_EMAIL\", \"otp_code\": \"XXXXXX\", \"new_password\": \"YeniSifre123\"}"
echo ""

# ─── STEP 4: Yeni Şifre ile Giriş ───
echo -e "${YELLOW}[STEP 4/4]${NC} Yeni şifre ile giriş yap..."
echo "Request: POST /api/login"
echo "Body: {\"email\": \"$TEST_EMAIL\", \"password\": \"YeniSifre123\"}"
echo ""

echo -e "${BLUE}═══════════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${BLUE}📱 MOBİL APP TEST:${NC}"
echo "1. Login ekranında 'Şifremi Unuttum?' linkine tıkla"
echo "2. E-posta adresini gir"
echo "3. 6 haneli OTP kodunu gir (15 dakikalık countdown)"
echo "4. Yeni şifre belirle (min 6 karakter)"
echo "5. Başarılı mesajı gör"
echo ""

echo -e "${BLUE}🌐 WEB APP TEST:${NC}"
echo "1. Login sayfasında 'Şifremi Unuttum?' butonuna tıkla"
echo "2. E-posta adresini gir (Stage 1)"
echo "3. 6 haneli OTP kodunu gir (Stage 2, countdown timer)"
echo "4. Yeni şifre belirle (Stage 3, password strength indicator)"
echo "5. Başarılı sayfayı gör ve geri dön"
echo ""

echo -e "${BLUE}🔍 API SWAGGER TESTI:${NC}"
echo "Backend API endpoints'ler Swagger UI üzerinden test edilebilir:"
echo "URL: http://127.0.0.1:8000/docs"
echo ""
echo "Endpoints:"
echo "  POST /api/auth/forgot-password - OTP kodu gönder"
echo "  POST /api/auth/verify-otp - OTP doğrula"
echo "  POST /api/auth/reset-password-otp - Şifre sıfırla"
echo ""

echo -e "${BLUE}✅ BEKLENEN YANIT FORMATLARI:${NC}"
echo ""
echo "POST /api/auth/forgot-password"
echo "{\"status\": \"success\", \"message\": \"E-posta adresinize şifre sıfırlama kodu gönderildi.\"}"
echo ""
echo "POST /api/auth/verify-otp"
echo "{\"status\": \"success\", \"message\": \"OTP kodu başarıyla doğrulandı. Yeni şifrenizi belirleyebilirsiniz.\"}"
echo ""
echo "POST /api/auth/reset-password-otp"
echo "{\"status\": \"success\", \"message\": \"Şifreniz başarıyla güncellendi. Lütfen yeni şifrenizle giriş yapın.\"}"
echo ""

echo -e "${BLUE}⚠️ HATA YANITLARI:${NC}"
echo ""
echo "Geçersiz OTP (400):"
echo "{\"detail\": \"Geçersiz OTP kodu.\"}"
echo ""
echo "Süresi Dolmuş OTP (400):"
echo "{\"detail\": \"OTP kodu süresi dolmuş. Lütfen yeni kod talep edin.\"}"
echo ""
echo "Zaten Kullanılmış OTP (400):"
echo "{\"detail\": \"Bu OTP kodu zaten kullanılmış.\"}"
echo ""
echo "Kısa Şifre (400):"
echo "{\"detail\": \"Şifre en az 6 karakter olmalıdır.\"}"
echo ""

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""
