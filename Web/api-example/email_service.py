"""
Candent AI — E-Posta Servisi
SMTP üzerinden e-posta gönderir: şifre sıfırlama, e-posta doğrulama, analiz bildirimi.
"""

import smtplib
import ssl
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

# ─── SMTP AYARLARI (.env dosyasından okunur) ───
# Not: .env dosyası main.py başlangıcında dotenv ile yüklenir.
SMTP_HOST = os.environ.get("SMTP_HOST", "smtp-mail.outlook.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
SMTP_FROM_NAME = os.environ.get("SMTP_FROM_NAME", "Candent AI")
SMTP_FROM_EMAIL = os.environ.get("SMTP_FROM_EMAIL", SMTP_USER)

# Frontend URL (şifre sıfırlama ve doğrulama linkleri için)
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")

print(f"[EMAIL CONFIG] Host={SMTP_HOST}, Port={SMTP_PORT}, User={SMTP_USER or '(BOŞ)'}, Configured={bool(SMTP_USER and SMTP_PASSWORD)}")


def _smtp_configured() -> bool:
    """SMTP ayarları yapılmış mı kontrol eder."""
    return bool(SMTP_USER and SMTP_PASSWORD)


def _send_email(to_email: str, subject: str, html_body: str) -> bool:
    """
    Genel SMTP e-posta gönderici.
    Başarılıysa True, hata olursa False döner (uygulamayı kırmaz).
    """
    if not _smtp_configured():
        print(f"[EMAIL] SMTP yapılandırılmamış. E-posta GÖNDERİLMEDİ → {to_email} | Konu: {subject}")
        return False

    msg = MIMEMultipart("alternative")
    msg["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            server.ehlo()
            context = ssl.create_default_context()
            server.starttls(context=context)
            server.ehlo()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(SMTP_FROM_EMAIL, to_email, msg.as_string())
        print(f"[EMAIL] ✅ Gönderildi → {to_email} | Konu: {subject}")
        return True
    except smtplib.SMTPAuthenticationError as e:
        print(f"[EMAIL] ❌ KİMLİK DOĞRULAMA HATASI → {to_email} | Şifre/kullanıcı hatalı: {e}")
        return False
    except smtplib.SMTPConnectError as e:
        print(f"[EMAIL] ❌ BAĞLANTI HATASI → {SMTP_HOST}:{SMTP_PORT} | {e}")
        return False
    except Exception as e:
        print(f"[EMAIL] ❌ HATA → {to_email} | {type(e).__name__}: {e}")
        return False


# ─── ORTAK HTML ŞABLON ───

def _base_template(title: str, content: str) -> str:
    """Tüm e-postalar için ortak kurumsal HTML şablonu."""
    return f"""<!DOCTYPE html>
<html lang="tr">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Roboto,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0a2540 0%,#0d9488 100%);padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:0.5px;">CANDENT AI</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.75);font-size:13px;">Yapay Zeka Destekli Diş Radyolojisi</p>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:36px 40px;">
            <h2 style="margin:0 0 20px;color:#0f172a;font-size:20px;font-weight:600;">{title}</h2>
            {content}
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f8fafc;padding:24px 40px;border-top:1px solid #e2e8f0;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">Bu e-posta Candent AI platformu tarafından otomatik olarak gönderilmiştir.</p>
            <p style="margin:6px 0 0;color:#94a3b8;font-size:12px;">© 2026 Candent AI — Tüm hakları saklıdır.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


# ═══════════════════════════════════════════════
# 1. ŞİFRE SIFIRLAMA E-POSTASI
# ═══════════════════════════════════════════════

def send_password_reset_email(to_email: str, user_name: str, reset_token: str) -> bool:
    """Şifre sıfırlama bağlantısı içeren e-posta gönderir."""
    reset_url = f"{FRONTEND_URL}/reset-password?token={reset_token}"

    content = f"""
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Merhaba <strong>{user_name}</strong>,
    </p>
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Hesabınız için şifre sıfırlama talebinde bulunuldu.
      Aşağıdaki butona tıklayarak yeni şifrenizi belirleyebilirsiniz:
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="{reset_url}"
         style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;
                padding:14px 36px;border-radius:10px;font-size:15px;font-weight:600;
                box-shadow:0 4px 14px rgba(13,148,136,0.3);">
        Şifremi Sıfırla
      </a>
    </div>
    <p style="color:#64748b;font-size:13px;line-height:1.6;">
      Bu bağlantı <strong>1 saat</strong> süreyle geçerlidir. Eğer şifre sıfırlama talebinde bulunmadıysanız bu e-postayı görmezden gelebilirsiniz.
    </p>
    <div style="background:#f8fafc;border-radius:8px;padding:12px 16px;margin-top:20px;border:1px solid #e2e8f0;">
      <p style="margin:0;color:#94a3b8;font-size:12px;">Buton çalışmıyorsa aşağıdaki bağlantıyı tarayıcınıza yapıştırın:</p>
      <p style="margin:6px 0 0;color:#0d9488;font-size:12px;word-break:break-all;">{reset_url}</p>
    </div>"""

    return _send_email(to_email, "Şifre Sıfırlama Talebi — Candent AI", _base_template("Şifre Sıfırlama", content))


# ═══════════════════════════════════════════════
# 2. E-POSTA DOĞRULAMA
# ═══════════════════════════════════════════════

def send_verification_email(to_email: str, user_name: str, verification_token: str) -> bool:
    """Kayıt sonrası e-posta doğrulama bağlantısı gönderir."""
    verify_url = f"{FRONTEND_URL}/verify-email?token={verification_token}"

    content = f"""
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Merhaba <strong>{user_name}</strong>,
    </p>
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Candent AI'a hoş geldiniz! Hesabınızı aktifleştirmek için lütfen e-posta adresinizi doğrulayın:
    </p>
    <div style="text-align:center;margin:32px 0;">
      <a href="{verify_url}"
         style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;
                padding:14px 36px;border-radius:10px;font-size:15px;font-weight:600;
                box-shadow:0 4px 14px rgba(13,148,136,0.3);">
        E-postamı Doğrula
      </a>
    </div>
    <p style="color:#64748b;font-size:13px;line-height:1.6;">
      Bu bağlantı <strong>24 saat</strong> süreyle geçerlidir.
    </p>
    <div style="background:#f8fafc;border-radius:8px;padding:12px 16px;margin-top:20px;border:1px solid #e2e8f0;">
      <p style="margin:0;color:#94a3b8;font-size:12px;">Buton çalışmıyorsa aşağıdaki bağlantıyı tarayıcınıza yapıştırın:</p>
      <p style="margin:6px 0 0;color:#0d9488;font-size:12px;word-break:break-all;">{verify_url}</p>
    </div>"""

    return _send_email(to_email, "E-posta Doğrulama — Candent AI", _base_template("E-posta Doğrulama", content))


# ═══════════════════════════════════════════════
# 3. ANALİZ TAMAMLANDI BİLDİRİMİ
# ═══════════════════════════════════════════════

def send_analysis_complete_email(
    to_email: str,
    doctor_name: str,
    patient_name: str,
    finding_count: int,
    analysis_id: int,
) -> bool:
    """Analiz tamamlandığında doktora bildirim e-postası gönderir."""
    dashboard_url = f"{FRONTEND_URL}/dashboard/result?id={analysis_id}"

    # Bulgu sayısına göre özet metin
    if finding_count == 0:
        badge = '<span style="display:inline-block;background:#dcfce7;color:#166534;padding:4px 14px;border-radius:20px;font-size:13px;font-weight:600;">Temiz Görüntü</span>'
        summary = "Röntgende herhangi bir patolojik bulgu tespit edilmedi."
    else:
        badge = f'<span style="display:inline-block;background:#fef3c7;color:#92400e;padding:4px 14px;border-radius:20px;font-size:13px;font-weight:600;">{finding_count} Bulgu Tespit Edildi</span>'
        summary = f"Yapay zeka analizi sonucunda toplam <strong>{finding_count}</strong> adet bulgu tespit edilmiştir."

    content = f"""
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Merhaba <strong>Dr. {doctor_name}</strong>,
    </p>
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      <strong>{patient_name}</strong> hastasına ait röntgen analizi tamamlandı.
    </p>
    <div style="text-align:center;margin:24px 0;">
      {badge}
    </div>
    <div style="background:#f8fafc;border-radius:12px;padding:20px;margin:20px 0;border:1px solid #e2e8f0;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="color:#94a3b8;font-size:13px;padding:4px 0;">Hasta</td>
          <td style="color:#0f172a;font-size:14px;font-weight:600;text-align:right;">{patient_name}</td>
        </tr>
        <tr>
          <td style="color:#94a3b8;font-size:13px;padding:4px 0;">Bulgu Sayısı</td>
          <td style="color:#0f172a;font-size:14px;font-weight:600;text-align:right;">{finding_count}</td>
        </tr>
        <tr>
          <td style="color:#94a3b8;font-size:13px;padding:4px 0;">Durum</td>
          <td style="color:#0f172a;font-size:14px;font-weight:600;text-align:right;">Tamamlandı ✓</td>
        </tr>
      </table>
    </div>
    <p style="color:#475569;font-size:15px;line-height:1.7;">{summary}</p>
    <div style="text-align:center;margin:32px 0;">
      <a href="{dashboard_url}"
         style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;
                padding:14px 36px;border-radius:10px;font-size:15px;font-weight:600;
                box-shadow:0 4px 14px rgba(13,148,136,0.3);">
        Sonuçları Görüntüle
      </a>
    </div>"""

    return _send_email(
        to_email,
        f"Analiz Tamamlandı: {patient_name} — Candent AI",
        _base_template("Analiz Tamamlandı", content),
    )


# ═══════════════════════════════════════════════
# 4. ŞİFRE SIFIRLAMA OTP KODU (YENİ)
# ═══════════════════════════════════════════════

def send_password_reset_otp_email(to_email: str, user_name: str, otp_code: str) -> bool:
    """
    6 haneli OTP kodu içeren şifre sıfırlama e-postası gönderir.
    Mobil ve web uygulamaları için.
    
    Args:
        to_email: Alıcı e-posta adresi
        user_name: Kullanıcı adı (kişiselleştirme için)
        otp_code: 6 haneli OTP kodu
    
    Returns:
        bool: Başarıysa True
    """
    
    content = f"""
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Merhaba <strong>{user_name}</strong>,
    </p>
    <p style="color:#475569;font-size:15px;line-height:1.7;">
      Hesabınız için şifre sıfırlama talebinde bulunuldu. 
      Şifrenizi sıfırlamak için aşağıdaki 6 haneli kodu kullanın:
    </p>
    
    <div style="background:linear-gradient(135deg,#f0fdfa 0%,#ccfbf1 100%);border:2px solid #0d9488;border-radius:12px;padding:32px;text-align:center;margin:32px 0;">
      <p style="margin:0;color:#64748b;font-size:13px;text-transform:uppercase;letter-spacing:2px;font-weight:600;">Şifre Sıfırlama Kodunuz</p>
      <p style="margin:16px 0 0;font-size:48px;font-weight:700;color:#0d9488;letter-spacing:12px;font-family:'Courier New',monospace;font-weight:bold;">{otp_code}</p>
      <p style="margin:12px 0 0;color:#0f766e;font-size:13px;font-weight:600;">Bu kod <strong>15 dakika</strong> geçerlidir</p>
    </div>
    
    <div style="background:#fef2f2;border-radius:8px;padding:16px;border-left:4px solid #dc2626;margin:20px 0;">
      <p style="margin:0;color:#7f1d1d;font-size:13px;font-weight:600;"><strong>⚠️ Güvenlik Uyarısı:</strong></p>
      <ul style="margin:8px 0 0;padding-left:18px;color:#991b1b;font-size:13px;line-height:1.6;">
        <li>Bu kodu hiç kimseyle paylaşmayın</li>
        <li>Candent AI personeli asla sizden OTP kodu istemez</li>
        <li>Bu e-postayı sizin tarafından istenmemişse, lütfen görmezden geliniz</li>
      </ul>
    </div>
    
    <p style="color:#64748b;font-size:13px;line-height:1.6;margin-top:24px;">
      Sorularınız varsa, destek ekibimizle iletişime geçin: <strong>support@candentai.com</strong>
    </p>"""

    return _send_email(
        to_email,
        f"Şifre Sıfırlama Kodunuz: {otp_code} — Candent AI",
        _base_template("Şifre Sıfırlama Kodu", content),
    )
