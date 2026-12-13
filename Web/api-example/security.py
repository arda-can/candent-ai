import hashlib
import hmac
import secrets
import string
import os
import bcrypt
import jwt
from datetime import datetime, timedelta

# --- SİBER GÜVENLİK KALKANI AYARLARI ---
# Gizli anahtarlar .env dosyasından okunur, kaynak koda yazılmaz.

PEPPER = os.environ.get("PEPPER", "")
JWT_SECRET = os.environ.get("JWT_SECRET", "")
if len(JWT_SECRET) < 32:
    # Boş ya da kısa anahtarla imzalanan token'lar kolayca taklit edilebilir.
    raise RuntimeError("JWT_SECRET ortam değişkeni en az 32 karakter olmalı (.env.example dosyasına bakın).")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24  # Token 24 saat geçerli
BCRYPT_ROUNDS = 12

def tuz_uret(uzunluk=16):
    """
    Kriptografik olarak güvenli rastgele tuz üretir (secrets modülü).
    bcrypt kendi tuzunu hash içinde saklar; bu değer eski kayıtlarla uyum için tutulur.
    """
    karakterler = string.ascii_letters + string.digits
    return ''.join(secrets.choice(karakterler) for _ in range(uzunluk))

def _biberle(sifre: str) -> bytes:
    """Şifreyi PEPPER ile HMAC-SHA256'dan geçirir; bcrypt'in 72 bayt sınırına takılmaz."""
    return hmac.new(PEPPER.encode("utf-8"), sifre.encode("utf-8"), hashlib.sha256).hexdigest().encode("ascii")

def guvenli_sifre_hashle(sifre: str, tuz: str = "") -> str:
    """
    Şifreyi bcrypt ile (12 tur, yavaş ve tuzlu) hashler.
    `tuz` parametresi eski çağrılarla uyum için duruyor; bcrypt kendi tuzunu üretir.
    """
    return bcrypt.hashpw(_biberle(sifre), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)).decode("ascii")

def _eski_sha256_hash(sifre: str, tuz: str) -> str:
    """Eski (bcrypt öncesi) kayıtları doğrulamak için 20 turluk SHA-256."""
    guncel_hash = hashlib.sha256((sifre + tuz + PEPPER).encode("utf-8")).hexdigest()
    for _ in range(19):
        guncel_hash = hashlib.sha256(guncel_hash.encode("utf-8")).hexdigest()
    return guncel_hash

def sifre_dogrula(girilen_sifre: str, veritabanindaki_tuz: str, veritabanindaki_hash: str) -> bool:
    """
    Girilen şifreyi kayıtlı hash ile karşılaştırır.
    bcrypt hash'leri "$2" ile başlar; diğerleri eski SHA-256 kayıtlarıdır.
    Karşılaştırmalar sabit sürelidir (zamanlama saldırısına karşı).
    """
    if not veritabanindaki_hash:
        return False
    if veritabanindaki_hash.startswith("$2"):
        try:
            return bcrypt.checkpw(_biberle(girilen_sifre), veritabanindaki_hash.encode("ascii"))
        except ValueError:
            return False
    deneme_hash = _eski_sha256_hash(girilen_sifre, veritabanindaki_tuz or "")
    return hmac.compare_digest(deneme_hash, veritabanindaki_hash)


# ─── JWT TOKEN FONKSİYONLARI ───

def jwt_olustur(user_id: int, role: str) -> str:
    """
    Kullanıcı girişi başarılıysa JWT token üretir.
    Payload: user_id, role, exp (son kullanma tarihi)
    """
    payload = {
        "sub": str(user_id),
        "role": role,
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def jwt_dogrula(token: str) -> dict | None:
    """
    Gelen Bearer token'ı doğrular ve payload'u döner.
    Geçersiz veya süresi dolmuşsa None döner.
    """
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None


def reset_token_olustur(user_id: int, email: str) -> str:
    """Şifre sıfırlama için 1 saatlik kısa ömürlü JWT token üretir."""
    payload = {
        "sub": str(user_id),
        "email": email,
        "purpose": "password_reset",
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(hours=1),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def reset_token_dogrula(token: str) -> dict | None:
    """Şifre sıfırlama token'ını doğrular. Amaç kontrolü yapar."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("purpose") != "password_reset":
            return None
        return payload
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None


def email_dogrulama_token_olustur(user_id: int, email: str) -> str:
    """E-posta doğrulama için 24 saatlik JWT token üretir."""
    payload = {
        "sub": str(user_id),
        "email": email,
        "purpose": "email_verification",
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(hours=24),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def email_dogrulama_token_dogrula(token: str) -> dict | None:
    """E-posta doğrulama token'ını doğrular."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("purpose") != "email_verification":
            return None
        return payload
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
        return None