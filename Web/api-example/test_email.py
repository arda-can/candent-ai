#!/usr/bin/env python3
"""
Candent AI — Email Gönderme Test Script
SMTP konfigürasyonunu test eder ve şifre sıfırlama emaili gönderir.
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from email_service import send_password_reset_email, _smtp_configured
from security import reset_token_olustur

def test_email_system():
    """Email sistemini test eder."""
    print("🔧 Candent AI Email Sistemi Test")
    print("=" * 50)

    # 1. SMTP Konfigürasyonu Kontrol
    print("1️⃣ SMTP Konfigürasyonu:")
    configured = _smtp_configured()
    print(f"   ✅ Yapılandırılmış: {configured}")

    if not configured:
        print("   ❌ SMTP ayarları eksik!")
        print("   .env dosyasındaki SMTP_USER ve SMTP_PASSWORD'ı doldurun")
        return False

    # 2. Test Email Gönder
    print("\n2️⃣ Test Email Gönderimi:")

    # Demo kullanıcı bilgileri
    test_email = "test@example.com"  # Bu email gerçek değil, sadece test
    test_name = "Test Kullanıcı"
    test_user_id = 1

    # Reset token oluştur
    reset_token = reset_token_olustur(test_user_id, test_email)
    print(f"   📧 Gönderilecek Email: {test_email}")
    print(f"   🔑 Reset Token: {reset_token[:20]}...")

    # Email gönder
    success = send_password_reset_email(test_email, test_name, reset_token)

    if success:
        print("   ✅ Email başarıyla gönderildi!")
        print("   📬 Gelen kutunuzu kontrol edin")
        return True
    else:
        print("   ❌ Email gönderilemedi!")
        print("   SMTP ayarlarını kontrol edin")
        return False

def test_real_email():
    """Gerçek bir email adresine test gönderir."""
    print("\n3️⃣ Gerçek Email Testi:")
    print("   ⚠️  Bu test gerçek bir email adresine gönderir")

    # Gerçek email adresi iste (kullanıcıdan)
    real_email = input("   📧 Test email adresi girin (ör: sizin_email@outlook.com): ").strip()

    if not real_email or "@" not in real_email:
        print("   ❌ Geçerli bir email adresi girin")
        return False

    # Demo bilgileri
    test_name = "Candent AI Test"
    test_user_id = 999
    reset_token = reset_token_olustur(test_user_id, real_email)

    print(f"   📧 Gönderiliyor: {real_email}")
    success = send_password_reset_email(real_email, test_name, reset_token)

    if success:
        print("   ✅ Test email gönderildi!")
        print("   📬 Email'i kontrol edin")
        return True
    else:
        print("   ❌ Email gönderilemedi!")
        return False

if __name__ == "__main__":
    print("🚀 Candent AI Email Test Başlatılıyor...\n")

    # Temel test
    basic_success = test_email_system()

    if basic_success:
        # Gerçek email testi (isteğe bağlı)
        choice = input("\n❓ Gerçek email testi yapmak ister misiniz? (y/N): ").strip().lower()
        if choice == 'y' or choice == 'yes':
            test_real_email()

    print("\n" + "=" * 50)
    print("📋 Sonraki Adımlar:")
    print("1. .env dosyasındaki SMTP ayarlarını doldurun")
    print("2. Outlook/Hotmail uygulama şifresi oluşturun")
    print("3. Backend'i yeniden başlatın")
    print("4. Web uygulamasında şifre sıfırlamayı test edin")
    print("=" * 50)