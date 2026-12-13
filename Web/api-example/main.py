import sys
import os
# .env dosyasını en başta yükle (SMTP, DB vs. ayarları için)
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

# Python'un klasördeki database, models ve security dosyalarını bulması için garanti yol
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi import UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
import shutil
import time
import uuid
import html
import re
import secrets  # OTP kodu üretmek için (kriptografik olarak güvenli)
from pathlib import Path

# Stripe import
import stripe

# Stripe konfigürasyonu
stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
STRIPE_PUBLISHABLE_KEY = os.environ.get("STRIPE_PUBLISHABLE_KEY", "")

# Email format doğrulama regex
EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')

# Kendi oluşturduğumuz dosyalarımızdan gerekli parçaları çağırıyoruz
from database import get_db, engine, Base
from models import User, Patient, Analysis, XRay, ToothFinding, Appointment, PasswordReset
from security import tuz_uret, guvenli_sifre_hashle, sifre_dogrula, jwt_olustur, jwt_dogrula, reset_token_olustur, reset_token_dogrula, email_dogrulama_token_olustur, email_dogrulama_token_dogrula
from email_service import send_password_reset_email, send_verification_email, send_analysis_complete_email, send_password_reset_otp_email
from datetime import datetime, date
# YOLO engine (projeyi kök dizinine ekleyerek import ediyoruz)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.append(ROOT)
try:
    from Yolo import ai_engine
except Exception:
    ai_engine = None

# Veritabanında eksik tablo varsa (salt sütunu dahil) otomatik oluşturur
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Candent AI API",
    description="Yapay zeka destekli diş radyolojisi analiz platformu REST API. "
                "YOLO v11 tabanlı hastalık tespiti, JWT kimlik doğrulama, "
                "hasta yönetimi, randevu sistemi ve SaaS plan yönetimi.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    contact={"name": "Candent AI", "email": "info@candentai.com"},
)

# ─── PLAN KONFİGÜRASYONU (Tek kaynak) ───
PLAN_CONFIG = {
    "free": {
        "name": "Ücretsiz Deneme",
        "quota": 3,
        "price": 0,
        "description": "Yeni kullanıcılar için başlangıç planı.",
        "features": ["3 AI Analiz Hakkı", "Temel Raporlama"],
    },
    "standart": {
        "name": "Standart Klinik",
        "quota": 150,
        "price": 1500,
        "description": "Küçük ve orta ölçekli klinikler için ideal.",
        "features": ["Aylık 150 Görüntüleme", "E-posta Desteği", "Temel Raporlama"],
    },
    "pro": {
        "name": "Pro Hastane",
        "quota": 1000,
        "price": 4999,
        "description": "Yoğun poliklinikler ve hastaneler için.",
        "features": ["Aylık 1000 Görüntüleme", "API Erişimi", "Öncelikli 7/24 Destek", "Gelişmiş İstatistikler"],
    },
}

def get_plan_name(plan_type: str) -> str:
    """Plan tipinden görüntüleme adını döner."""
    return PLAN_CONFIG.get(plan_type, PLAN_CONFIG["free"])["name"]

def build_plan_info(user) -> dict:
    """Kullanıcıdan standart plan_info dict'i oluşturur."""
    pt = user.plan_type or "free"
    tq = user.total_quota if user.total_quota is not None else PLAN_CONFIG.get(pt, PLAN_CONFIG["free"])["quota"]
    uq = user.used_quota or 0
    return {
        "plan_type": pt,
        "plan_name": get_plan_name(pt),
        "total_quota": tq,
        "used_quota": uq,
        "remaining_quota": max(tq - uq, 0),
        "billing_date": user.billing_date.isoformat() if user.billing_date else None,
    }

# Statik sonuçlar (analiz görselleri) dizini
os.makedirs("results", exist_ok=True)
app.mount("/results", StaticFiles(directory="results"), name="results")

# Profil fotoğrafları dizini
os.makedirs("uploads/avatars", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


# ─── INPUT SANİTİZASYON ───
def sanitize(text: str | None) -> str | None:
    """HTML/XSS içeriklerini temizler. None değer geçilirse None döner."""
    if text is None:
        return None
    # HTML entity encoding (script, tag enjeksiyonunu önler)
    cleaned = html.escape(text.strip())
    return cleaned


# --- CORS AYARLARI ---
ALLOWED_ORIGINS = [
    "http://localhost:5173",       # Vite dev server
    "http://localhost:3000",       # Alternatif dev server
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
    "http://10.200.113.54:5173",   # LAN erişimi (Web)
    "http://10.200.113.54:8081",   # Expo Metro
    "http://10.200.113.54:8000",   # Mobil uygulamadan API çağrıları
    "*",  # Development için: mobil cihazlardan tüm isteklere izin ver
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# ─── JWT DOĞRULAMA FONKSİYONU (Dependency) ───
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

security_scheme = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Bearer token'dan kullanıcıyı çözer.
    Token yoksa veya geçersizse 401 döner.
    """
    if not credentials:
        raise HTTPException(status_code=401, detail="Kimlik doğrulama gerekli. Lütfen giriş yapın.")
    
    payload = jwt_dogrula(credentials.credentials)
    if not payload:
        raise HTTPException(status_code=401, detail="Token geçersiz veya süresi dolmuş.")
    
    user_id = int(payload["sub"])
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Kullanıcı bulunamadı.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Hesabınız devre dışı bırakılmış.")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Sadece admin rolünü kabul eder."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Bu işlem için admin yetkisi gereklidir.")
    return current_user

# --- VERİ ŞABLONLARI (Pydantic) ---
class UserCreate(BaseModel):
    full_name: str
    clinic_name: str | None = None
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserProfile(BaseModel):
    full_name: str
    email: str
    tc_no: str | None = None
    phone: str | None = None
    clinic_name: str | None = None

class PatientResponse(BaseModel):
    id: int
    full_name: str
    tc_no: str | None
    date_of_birth: str | None
    gender: str | None
    created_at: datetime | None

class ToothAnalysisResult(BaseModel):
    tooth: str
    condition: str
    confidence: float
    severity: str
    fdi_number: int | None = None

class ActivatePlanRequest(BaseModel):
    user_id: int
    plan_type: str  # 'standart' veya 'pro'

class SaveAnalysisRequest(BaseModel):
    patient_name: str
    patient_tc_no: str | None = None
    patient_birth_date: str | None = None
    patient_gender: str | None = None
    image_path: str | None = None
    file_type: str = "jpg"
    fdi_numbers: str | None = None
    detected_diseases: str
    doctor_notes: str | None = None
    processing_time_ms: int | None = None
    results: list[ToothAnalysisResult]

class PasswordResetRequest(BaseModel):
    email: str

class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str

# ═══════════════════════════════════════════════════════════════════════════
# OTP-TABANLI ŞİFRE SIFIRLAMA MODELLERİ (MOBİL & WEB İÇİN)
# ═══════════════════════════════════════════════════════════════════════════

class ForgotPasswordRequest(BaseModel):
    """Şifre sıfırlama talebini başlatır (sadece e-posta)."""
    email: str

class VerifyOTPRequest(BaseModel):
    """OTP kodunu doğrular."""
    email: str
    otp_code: str  # 6 haneli kod

class ResetPasswordWithOTPRequest(BaseModel):
    """OTP ile şifreyi sıfırlar."""
    email: str
    otp_code: str
    new_password: str  # En az 6 karakter

# --- PLAN ENDPOINTLERİ ---
@app.get("/api/plans")
def get_plans():
    """Mevcut plan seçeneklerini döner (frontend için tek kaynak)."""
    result = []
    for key, cfg in PLAN_CONFIG.items():
        if key == "free":
            continue  # Ücretsiz planı satın alma listesinde gösterme
        result.append({
            "key": key,
            "name": cfg["name"],
            "quota": cfg["quota"],
            "price": cfg["price"],
            "description": cfg["description"],
            "features": cfg["features"],
        })
    return result


# ═══════════════════════════════════════════════
# STRIPE ÖDEME ENTEGRASYONU
# ═══════════════════════════════════════════════

class CreatePaymentIntentRequest(BaseModel):
    plan_type: str  # "standart" veya "pro"
    amount: int     # Kuruş cinsinden (örn: 150000 = 1500 TL)

@app.post("/api/create-payment-intent")
def create_payment_intent(
    req: CreatePaymentIntentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Stripe Payment Intent oluşturur.
    Frontend'den çağrılır, güvenli ödeme için kullanılır.
    """
    if not stripe.api_key:
        raise HTTPException(status_code=500, detail="Stripe yapılandırılmamış.")

    if req.plan_type not in PLAN_CONFIG or req.plan_type == "free":
        raise HTTPException(status_code=400, detail="Geçersiz plan tipi.")

    plan_config = PLAN_CONFIG[req.plan_type]
    expected_amount = plan_config["price"] * 100  # TL'yi kuruşa çevir

    if req.amount != expected_amount:
        raise HTTPException(status_code=400, detail="Geçersiz tutar.")

    try:
        # Stripe Payment Intent oluştur
        intent = stripe.PaymentIntent.create(
            amount=req.amount,
            currency="try",
            metadata={
                "user_id": str(current_user.id),
                "plan_type": req.plan_type,
                "user_email": current_user.email
            },
            description=f"Candent AI {plan_config['name']} Plan Ödemesi",
            receipt_email=current_user.email,
            # Test mode için otomatik onay (production'da kaldır)
            automatic_payment_methods={"enabled": True}
        )

        return {
            "client_secret": intent.client_secret,
            "payment_intent_id": intent.id,
            "publishable_key": STRIPE_PUBLISHABLE_KEY
        }

    except stripe.error.StripeError as e:
        raise HTTPException(status_code=400, detail=f"Stripe hatası: {str(e)}")


@app.post("/api/stripe-webhook")
async def stripe_webhook(request: Request, db: Session = Depends(get_db)):
    """
    Stripe webhook endpoint'i.
    Ödeme başarılı olduğunda planı aktif eder.
    """
    payload = await request.body()
    sig_header = request.headers.get('stripe-signature')

    try:
        # Webhook signature doğrulama (production için gerekli)
        # event = stripe.Webhook.construct_event(payload, sig_header, STRIPE_WEBHOOK_SECRET)

        # Test için signature kontrolü atla
        import json
        event = json.loads(payload)

    except ValueError as e:
        raise HTTPException(status_code=400, detail="Webhook payload hatası")

    # Sadece payment_intent.succeeded event'ini işle
    if event['type'] == 'payment_intent.succeeded':
        payment_intent = event['data']['object']

        # Metadata'dan bilgileri al
        user_id = int(payment_intent['metadata']['user_id'])
        plan_type = payment_intent['metadata']['plan_type']

        # Kullanıcıyı bul ve planı güncelle
        user = db.query(User).filter(User.id == user_id).first()
        if user and plan_type in PLAN_CONFIG:
            cfg = PLAN_CONFIG[plan_type]
            user.plan_type = plan_type
            user.total_quota = cfg["quota"]
            user.used_quota = 0
            user.billing_date = datetime.utcnow()
            db.commit()

            print(f"✅ Plan aktif edildi: {user.email} → {plan_type}")

    return {"status": "success"}


@app.post("/api/activate-plan")
def activate_plan(req: ActivatePlanRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Ödeme sonrası kullanıcının planını DB'de günceller.
    used_quota sıfırlanır, billing_date şimdiye ayarlanır.
    """
    if req.plan_type not in PLAN_CONFIG or req.plan_type == "free":
        raise HTTPException(status_code=400, detail="Geçersiz plan tipi.")

    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

    cfg = PLAN_CONFIG[req.plan_type]
    user.plan_type = req.plan_type
    user.total_quota = cfg["quota"]
    user.used_quota = 0
    user.billing_date = datetime.utcnow()
    db.commit()
    db.refresh(user)

    return {
        "status": "success",
        "message": f"{cfg['name']} planınız aktif edildi.",
        "plan_info": build_plan_info(user),
    }


# --- 1. KAYIT OL (REGISTER) ---
@app.post("/api/register")
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    # Email format doğrulama
    if not EMAIL_REGEX.match(user_data.email):
        raise HTTPException(status_code=400, detail="Geçerli bir e-posta adresi giriniz.")
    # Minimum şifre uzunluğu
    if len(user_data.password) < 6:
        raise HTTPException(status_code=400, detail="Şifre en az 6 karakter olmalıdır.")
    # Daha önce bu email ile kayıt olmuş mu?
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Bu e-posta adresi zaten kayıtlı.")

    # Senin 20 katmanlı SHA-256 motorunu çalıştırıyoruz
    yeni_tuz = tuz_uret() 
    yeni_hashli_sifre = guvenli_sifre_hashle(user_data.password, yeni_tuz) 

    new_user = User(
        full_name=sanitize(user_data.full_name),
        email=user_data.email,
        clinic_name=sanitize(user_data.clinic_name),
        hashed_password=yeni_hashli_sifre, 
        salt=yeni_tuz,                     
        role="doctor"                      
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # E-posta doğrulama maili gönder
    verification_token = email_dogrulama_token_olustur(new_user.id, new_user.email)
    send_verification_email(new_user.email, new_user.full_name, verification_token)

    # Kayıt sonrası otomatik JWT token üret
    token = jwt_olustur(new_user.id, new_user.role)

    return {
        "message": "Kayıt başarılı! Lütfen e-posta adresinizi doğrulayın.",
        "token": token,
        "user_id": new_user.id,
        "full_name": new_user.full_name,
        "role": new_user.role,
        "email": new_user.email,
        "email_verified": False,
        "plan_info": build_plan_info(new_user),
    }


# --- ŞİFRE SIFIRLAMA ---
@app.post("/api/auth/password-reset-request")
def password_reset_request(data: PasswordResetRequest, db: Session = Depends(get_db)):
    """Şifre sıfırlama token'ı oluşturur. Gerçek projede e-posta gönderilir."""
    user = db.query(User).filter(User.email == data.email).first()
    # Güvenlik: Kullanıcı yoksa bile aynı mesajı döndür (varlık sızdırma)
    if not user:
        return {"status": "success", "message": "E-posta adresinize sıfırlama bağlantısı gönderildi."}
    
    token = reset_token_olustur(user.id, user.email)
    # E-posta ile sıfırlama bağlantısı gönder
    send_password_reset_email(user.email, user.full_name, token)
    return {
        "status": "success",
        "message": "E-posta adresinize sıfırlama bağlantısı gönderildi.",
    }


@app.post("/api/auth/reset-password")
def reset_password(data: PasswordResetConfirm, db: Session = Depends(get_db)):
    """Token ile şifre sıfırlama işlemi."""
    payload = reset_token_dogrula(data.token)
    if not payload:
        raise HTTPException(status_code=400, detail="Sıfırlama bağlantısı geçersiz veya süresi dolmuş.")
    
    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    
    # Yeni şifreyi hashle
    yeni_tuz = tuz_uret()
    yeni_hash = guvenli_sifre_hashle(data.new_password, yeni_tuz)
    user.salt = yeni_tuz
    user.hashed_password = yeni_hash
    user.failed_login_attempts = 0
    user.locked_until = None
    db.commit()
    
    return {"status": "success", "message": "Şifreniz başarıyla güncellendi. Giriş yapabilirsiniz."}


# ═══════════════════════════════════════════════════════════════════════════
# OTP-TABANLI ŞİFRE SIFIRLAMA ENDPOİNTLERİ (MOBİL & WEB)
# ═══════════════════════════════════════════════════════════════════════════

@app.post("/api/auth/forgot-password")
def forgot_password(data: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Şifre sıfırlama talebini başlatır.
    - 6 haneli OTP kodu oluşturur
    - Veritabanına kaydeder (15 dakika geçerlilikleri)
    - E-posta ile gönderir
    
    Güvenlik: Kullanıcı yoksa bile 200 OK döner (email enumeration önleme)
    """
    
    user = db.query(User).filter(User.email == data.email).first()
    
    # Güvenlik: Kullanıcı yoksa bile başarı mesajı döndür (varlık sızdırma)
    if not user:
        return {
            "status": "success",
            "message": "E-posta adresinize şifre sıfırlama kodu gönderildi.",
        }
    
    # Mevcut geçerli OTP'leri sil (birden fazla deneme için)
    db.query(PasswordReset).filter(
        PasswordReset.email == data.email,
        PasswordReset.is_used == False,
        PasswordReset.expires_at > datetime.utcnow(),
    ).delete()
    
    # 6 haneli OTP kodu oluştur
    otp_code = f"{secrets.randbelow(10**6):06d}"
    
    # 15 dakika sonra expire olacak şekilde veritabanına kaydet
    expires_at = datetime.utcnow()
    expires_at = expires_at.replace(second=0, microsecond=0)
    from datetime import timedelta
    expires_at = expires_at + timedelta(minutes=15)
    
    password_reset = PasswordReset(
        email=data.email,
        otp_code=otp_code,
        is_used=False,
        expires_at=expires_at,
    )
    
    db.add(password_reset)
    db.commit()
    
    # OTP'yi e-postayla gönder
    send_password_reset_otp_email(user.email, user.full_name, otp_code)
    
    return {
        "status": "success",
        "message": "E-posta adresinize şifre sıfırlama kodu gönderildi.",
    }


@app.post("/api/auth/verify-otp")
def verify_otp(data: VerifyOTPRequest, db: Session = Depends(get_db)):
    """
    OTP kodunu doğrular.
    - E-posta + OTP kombinasyonu kontrol eder
    - Kodun süresinin dolup dolmadığını kontrol eder
    - Kodun zaten kullanılıp kullanılmadığını kontrol eder
    """
    
    # OTP'yi veritabanından bul
    otp_record = db.query(PasswordReset).filter(
        PasswordReset.email == data.email,
        PasswordReset.otp_code == data.otp_code,
    ).first()
    
    # Kod bulunamadıysa veya geçersizse
    if not otp_record:
        raise HTTPException(
            status_code=400,
            detail="Geçersiz OTP kodu.",
        )
    
    # Kod zaten kullanılmışsa
    if otp_record.is_used:
        raise HTTPException(
            status_code=400,
            detail="Bu OTP kodu zaten kullanılmış.",
        )
    
    # Kodun süresi dolmuşsa
    if otp_record.expires_at < datetime.utcnow():
        raise HTTPException(
            status_code=400,
            detail="OTP kodu süresi dolmuş. Lütfen yeni kod talep edin.",
        )
    
    # Başarılıysa, kodunu "doğrulandı" olarak işaretle (henüz kullanma)
    otp_record.is_used = True
    db.commit()
    
    return {
        "status": "success",
        "message": "OTP kodu başarıyla doğrulandı. Yeni şifrenizi belirleyebilirsiniz.",
    }


@app.post("/api/auth/reset-password-otp")
def reset_password_with_otp(data: ResetPasswordWithOTPRequest, db: Session = Depends(get_db)):
    """
    OTP ile şifreyi sıfırlar.
    - Geçerli bir OTP kodu kontrol eder
    - Yeni şifreyi hashle ve kaydet
    - Eski login denemelerini temizle
    """
    
    # Kullanıcıyı bul
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="Kullanıcı bulunamadı.",
        )
    
    # OTP'yi doğrula
    otp_record = db.query(PasswordReset).filter(
        PasswordReset.email == data.email,
        PasswordReset.otp_code == data.otp_code,
    ).first()
    
    if not otp_record:
        raise HTTPException(
            status_code=400,
            detail="Geçersiz OTP kodu.",
        )
    
    # Kod zaten kullanılmışsa
    if not otp_record.is_used:
        raise HTTPException(
            status_code=400,
            detail="OTP kodu önce doğrulanmalıdır.",
        )
    
    # Kodun süresi dolmuşsa
    if otp_record.expires_at < datetime.utcnow():
        raise HTTPException(
            status_code=400,
            detail="OTP kodu süresi dolmuş.",
        )
    
    # Yeni şifreyi validasyon et
    if len(data.new_password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Şifre en az 6 karakter olmalıdır.",
        )
    
    # Şifreyi hashle ve kaydet
    yeni_tuz = tuz_uret()
    yeni_hash = guvenli_sifre_hashle(data.new_password, yeni_tuz)
    
    user.salt = yeni_tuz
    user.hashed_password = yeni_hash
    user.failed_login_attempts = 0  # Başarısız login denemelerini temizle
    user.locked_until = None  # Kilitlenmeyi kaldır
    
    # OTP'yi "TAMAM" olarak işaretle (silme yerine)
    otp_record.is_used = True
    
    db.commit()
    
    return {
        "status": "success",
        "message": "Şifreniz başarıyla güncellendi. Lütfen yeni şifrenizle giriş yapın.",
    }


# --- 2. GİRİŞ YAP (LOGIN) ---
def _get_lockout_seconds(attempts: int) -> int:
    """Kademeli bekleme süresi hesapla."""
    if attempts < 3:
        return 0
    if attempts == 3:
        return 3
    if attempts == 4:
        return 10
    if attempts == 5:
        return 60
    # 6+ denemede: önceki sürenin 2 katı (60 * 2^(n-5))
    return 60 * (2 ** (attempts - 5))

@app.post("/api/login")
def login(user_data: UserLogin, db: Session = Depends(get_db)):
    # Kullanıcıyı bul
    user = db.query(User).filter(User.email == user_data.email).first()

    # Kullanıcı yoksa → genel hata (kullanıcı varlığını sızdırma)
    if not user:
        raise HTTPException(status_code=400, detail="E-posta veya şifre hatalı.")

    # Engelleme kontrolü: locked_until süresi dolmamışsa giriş reddet
    now = datetime.utcnow()
    if user.locked_until and user.locked_until > now:
        remaining = int((user.locked_until - now).total_seconds()) + 1
        raise HTTPException(
            status_code=429,
            detail=f"Çok fazla hatalı deneme. Lütfen {remaining} saniye bekleyin.",
            headers={"Retry-After": str(remaining)}
        )

    # Şifre doğrulama
    if not sifre_dogrula(user_data.password, user.salt, user.hashed_password):
        # Hatalı giriş: sayacı artır ve kademeli engelleme uygula
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        lockout_secs = _get_lockout_seconds(user.failed_login_attempts)
        if lockout_secs > 0:
            from datetime import timedelta
            user.locked_until = now + timedelta(seconds=lockout_secs)
        db.commit()

        # Engel süresi varsa kullanıcıya bildir
        if lockout_secs > 0:
            raise HTTPException(
                status_code=429,
                detail=f"Çok fazla hatalı deneme. Lütfen {lockout_secs} saniye bekleyin.",
                headers={"Retry-After": str(lockout_secs)}
            )
        raise HTTPException(status_code=400, detail="E-posta veya şifre hatalı.")

    # GİRİŞ BAŞARILI: sayaçları sıfırla
    user.failed_login_attempts = 0
    user.locked_until = None

    # Aylık kota sıfırlama kontrolü (ücretli planlar için)
    if user.billing_date and user.plan_type and user.plan_type != 'free':
        next_billing = user.billing_date
        # billing_date'den 1 ay geçmişse used_quota sıfırla
        from dateutil.relativedelta import relativedelta
        next_billing = user.billing_date + relativedelta(months=1)
        if datetime.utcnow() >= next_billing:
            user.used_quota = 0
            user.billing_date = datetime.utcnow()

    db.commit()

    # JWT token üret
    token = jwt_olustur(user.id, user.role)

    return {
        "status": "success",
        "message": f"Hoş geldin, {user.full_name}", 
        "token": token,
        "user_id": user.id,
        "full_name": user.full_name,
        "role": user.role,
        "email": user.email,
        "email_verified": bool(user.email_verified),
        "profile_image_url": user.profile_image_path,
        "plan_info": build_plan_info(user)
    }


# --- 3. İSTATİSTİKLER (STATS) ---
@app.get("/api/stats")
def get_stats(
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db),
    user_id: int | None = None
):
    """
    Kullanıcı özel istatistikleri döner:
    - Toplam Analiz: Bu kullanıcıya ait tüm analizler
    - Bugün Yapılan: Bu kullanıcıya ait bugünkü analizler
    - Kayıtlı Hasta: Bu kullanıcıya ait benzersiz hasta sayısı
    - Ortalama İşlem Süresi
    
    Opsiyonel user_id parametresi ile başka kullanıcının istatistiklerini alabilirsiniz (admin yetkisi gerekli).
    """
    
    # Eğer user_id parametresi verilmişse ve farklıysa, admin yetkisi kontrol et
    if user_id is not None and user_id != current_user.id:
        if current_user.role != "admin":
            raise HTTPException(status_code=403, detail="Diğer kullanıcıların istatistiklerini görmek için admin yetkisi gereklidir.")
        uid = user_id
    else:
        uid = current_user.id
    
    # Bugünkü tarih
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())
    
    # 1. Toplam analiz sayısı (bu kullanıcıya ait)
    # XRay tablosundan user_id eşleşenleri ve onların Analysis'lerini say
    total_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid
    ).count()
    
    # 2. Bugün yapılan analiz sayısı (bu kullanıcıya ait)
    today_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid,
        Analysis.analyzed_at >= today_start,
        Analysis.analyzed_at <= today_end
    ).count()
    
    # 3. Kayıtlı hasta sayısı (bu kullanıcıya ait benzersiz hastalar)
    # Hastalar tablosunda registered_by_id ile kullanıcıyı buluyoruz
    total_patients = db.query(Patient).filter(
        Patient.registered_by_id == uid
    ).count()
    
    # 4. Ortalama işlem süresi (milisaniye)
    analyses_with_time = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid,
        Analysis.processing_time_ms.isnot(None)
    ).all()
    
    avg_processing_time = 0
    if analyses_with_time:
        total_time = sum(a.processing_time_ms for a in analyses_with_time if a.processing_time_ms)
        avg_processing_time = round(total_time / len(analyses_with_time), 2)
    
    # 5. Kullanıcının kota bilgisi (DB'den)
    user = db.query(User).filter(User.id == uid).first()
    plan = build_plan_info(user) if user else {"plan_type": "free", "plan_name": get_plan_name("free"), "total_quota": PLAN_CONFIG["free"]["quota"], "used_quota": 0, "remaining_quota": PLAN_CONFIG["free"]["quota"], "billing_date": None}

    return {
        "total_analyses": total_analyses,
        "total_patients": total_patients,
        "today_analyses": today_analyses,
        "average_processing_time_ms": avg_processing_time,
        **plan
    }


# --- 4. KULLANICI PROFİLİ (GET) ---
@app.get("/api/user/profile")
def get_user_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Giriş yapan kullanıcının profil bilgilerini döner
    """
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "tc_no": user.tc_no,
        "phone": user.phone,
        "clinic_name": user.clinic_name,
        "role": user.role,
        "profile_image_url": user.profile_image_path
    }


# --- 4B. PROFİL FOTOĞRAFI YÜKLE ---
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

@app.post("/api/user/profile/upload-image")
def upload_profile_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Profil fotoğrafı yükler.
    Dosya user_id + uuid ile benzersiz isimlendirilir.
    Eski fotoğraf varsa diskten silinir.
    """
    # Kullanıcıyı bul
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

    # Dosya tipi kontrolü
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Geçersiz dosya formatı. Sadece JPG, PNG, WebP ve GIF desteklenir.",
        )

    # Dosya boyutu kontrolü
    contents = file.file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail="Dosya boyutu 5 MB'ı aşamaz.")
    file.file.seek(0)

    # Uzantıyı belirle
    ext_map = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}
    ext = ext_map.get(file.content_type, ".jpg")

    # Benzersiz dosya adı: user_{id}_{uuid kısaltması}{uzantı}
    unique_name = f"user_{current_user.id}_{uuid.uuid4().hex[:8]}{ext}"
    save_path = Path("uploads/avatars") / unique_name

    # Eski fotoğrafı sil (dosya sisteminden)
    if user.profile_image_path:
        old_file = Path(user.profile_image_path.lstrip("/"))
        if old_file.exists():
            old_file.unlink(missing_ok=True)

    # Yeni dosyayı kaydet
    with open(save_path, "wb") as f:
        f.write(contents)

    # DB'ye göreli URL yaz
    url_path = f"/uploads/avatars/{unique_name}"
    user.profile_image_path = url_path
    db.commit()
    db.refresh(user)

    return {
        "status": "success",
        "message": "Profil fotoğrafı güncellendi.",
        "profile_image_url": url_path,
    }


# --- 5. KULLANICI PROFİLİ (PUT/UPDATE) ---
@app.put("/api/user/profile")
def update_user_profile(profile_data: UserProfile = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Giriş yapan kullanıcının profil bilgilerini güncelle
    TC No: 11 hane olmalı
    Telefon: 10-11 hane olmalı (sadece rakam)
    """
    if not profile_data:
        raise HTTPException(status_code=400, detail="Profil verisi gereklidir.")
    
    # TC No Validasyonu
    if profile_data.tc_no and len(profile_data.tc_no) != 11:
        raise HTTPException(status_code=400, detail="TC Kimlik No 11 hane olmalıdır.")
    
    # Telefon No Validasyonu (10-11 hane)
    if profile_data.phone:
        phone_digits = profile_data.phone.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
        if not phone_digits.isdigit() or len(phone_digits) < 10 or len(phone_digits) > 11:
            raise HTTPException(status_code=400, detail="Lütfen geçerli bir telefon numarası giriniz (10-11 hane, sadece rakam).")
        # Veri tabanına sadece rakam halini kaydet
        profile_data.phone = phone_digits
    
    user = db.query(User).filter(User.id == current_user.id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    
    # Profil bilgilerini güncelle
    user.full_name = sanitize(profile_data.full_name)
    user.email = profile_data.email
    user.tc_no = profile_data.tc_no
    user.phone = profile_data.phone
    user.clinic_name = sanitize(profile_data.clinic_name)
    
    db.commit()
    db.refresh(user)
    
    return {
        "status": "success",
        "message": "Profil bilgileriniz güncellendi",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "tc_no": user.tc_no,
            "phone": user.phone,
            "clinic_name": user.clinic_name,
            "role": user.role
        }
    }


# --- 6. KULLANICIYa ÖZEL HASTALAR LİSTESİ ---
@app.get("/api/patients")
def get_user_patients(page: int = 1, per_page: int = 20, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Giriş yapan kullanıcının kayıtlı olduğu hastaları sayfalı döner.
    page: Sayfa numarası (1'den başlar)
    per_page: Sayfa başına kayıt (varsayılan 20, max 100)
    """
    uid = current_user.id
    
    if per_page > 100:
        per_page = 100
    if page < 1:
        page = 1
    
    query = db.query(Patient).filter(
        Patient.registered_by_id == uid
    ).order_by(
        Patient.created_at.desc()
    )
    
    total = query.count()
    patients = query.offset((page - 1) * per_page).limit(per_page).all()
    
    result = []
    for p in patients:
        # Son analizin bulgu sayısını hesapla
        finding_count = 0
        if p.xrays:
            # En son XRay'in analizindeki bulgu sayısı
            latest_xray = sorted(p.xrays, key=lambda x: x.uploaded_at or datetime.min, reverse=True)[0]
            if latest_xray.analysis and latest_xray.analysis.tooth_findings:
                finding_count = len(latest_xray.analysis.tooth_findings)
        result.append({
            "id": p.id,
            "patient_id": p.id,
            "full_name": p.full_name,
            "tc_no": p.tc_no,
            "date_of_birth": p.date_of_birth,
            "gender": p.gender,
            "created_at": p.created_at,
            "analysis_count": len(p.xrays),
            "last_analysis_findings": finding_count
        })
    return {
        "patients": result,
        "total": total,
        "page": page,
        "per_page": per_page,
        "total_pages": (total + per_page - 1) // per_page
    }


# --- 6B. SON ANALİZLER (RECENT ANALYSES) ---
@app.get("/api/recent-analyses")
def get_recent_analyses(limit: int = 10, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Kullanıcının en son yaptığı analizleri döner (Dashboard'da 'Son Aktiviteler' için)
    """
    uid = current_user.id
    
    # Son analizleri al (XRay tablosu üzerinden)
    recent_xrays = db.query(XRay, Patient, Analysis).join(
        Patient, XRay.patient_id == Patient.id
    ).outerjoin(
        Analysis, XRay.id == Analysis.xray_id
    ).filter(
        XRay.technician_id == uid
    ).order_by(
        XRay.uploaded_at.desc()
    ).limit(limit).all()
    
    analyses = []
    for xray, patient, analysis in recent_xrays:
        analyses.append({
            "id": analysis.id if analysis else xray.id,
            "xray_id": xray.id,
            "patient_id": patient.id,
            "patient_name": patient.full_name,
            "tc_no": patient.tc_no,
            "detected_diseases": analysis.detected_diseases if analysis else "Beklemede",
            "analysis_status": "Tamamlandı" if analysis else "Analiz Ediliyor",
            "found_findings": len(analysis.tooth_findings) if analysis else 0,
            "analyzed_at": analysis.analyzed_at.isoformat() if analysis and analysis.analyzed_at else xray.uploaded_at.isoformat() if xray.uploaded_at else None,
            "processed_image_url": analysis.processed_image_path if analysis else None
        })
    
    return analyses


# --- 6B2. HASTA ANALİZLERİ TARİHÇESİ (PATIENT ANALYSIS HISTORY) ---
@app.get("/api/patients/{patient_id}/analyses")
def get_patient_analysis_history(
    patient_id: int, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """
    Belirli hastanın TÜM analizlerini döner (tarih sırasıyla eski → yeni).
    - Kullanıcı kontrolü: hasta bu kullanıcıya mı ait?
    - Trend analizi için istatistikler hesaplar
    - Hastalık dağılımı, zaman-based istatistikler
    """
    # Hasta var mı ve bu kullanıcıya mı ait kontrol et
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Hasta bulunamadı.")
    if patient.registered_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Bu hastaya erişim yetkiniz yok.")
    
    # Hastanın tüm X-ray'lerini al
    xrays = db.query(XRay).filter(
        XRay.patient_id == patient_id
    ).order_by(
        XRay.uploaded_at.asc()  # Eski → Yeni
    ).all()
    
    # Analiz verilerini topla
    analyses = []
    all_findings = []
    disease_map = {}  # Hastalık frekans sayması
    
    for xray in xrays:
        if not xray.analysis:
            continue
        
        analysis = xray.analysis
        findings = []
        
        for tf in analysis.tooth_findings:
            finding_dict = {
                "tooth": f"Diş {tf.fdi_number}" if tf.fdi_number else "Diş ??",
                "fdi_number": tf.fdi_number,
                "condition": tf.finding_type or "Bilinmeyen",
                "confidence": float(tf.confidence_score or 0),
                "severity": classify_severity(tf.finding_type)
            }
            findings.append(finding_dict)
            all_findings.append(finding_dict)
            
            # Hastalık haritasını güncelle
            condition = tf.finding_type or "Bilinmeyen"
            disease_map[condition] = disease_map.get(condition, 0) + 1
        
        analyses.append({
            "analysis_id": analysis.id,
            "xray_id": xray.id,
            "analyzed_at": analysis.analyzed_at.isoformat() if analysis.analyzed_at else None,
            "uploaded_at": xray.uploaded_at.isoformat() if xray.uploaded_at else None,
            "findings": findings,
            "findings_count": len(findings),
            "diseases": analysis.detected_diseases or "Bulgular: Yok",
            "fdi_numbers": analysis.fdi_numbers or "",
            "processing_time_ms": analysis.processing_time_ms or 0,
            "doctor_notes": analysis.doctor_notes or ""
        })
    
    # --- TREND İSTATİSTİKLERİ ---
    total_analyses = len(analyses)
    total_findings = len(all_findings)
    
    # Ağırlıklı bulgu sayısı (derin çürük = 3, diğer = 1)
    weighted_score = 0
    for finding in all_findings:
        severity = finding["severity"]
        if severity == "high":
            weighted_score += 3
        elif severity == "medium":
            weighted_score += 1
    
    # Son analiz (varsa)
    last_analysis = None
    if analyses:
        last_analysis = analyses[-1]
    
    # İlk analiz (varsa)
    first_analysis = None
    if analyses:
        first_analysis = analyses[0]
    
    # Trend belirleme
    trend = "stable"
    if first_analysis and last_analysis and total_analyses > 1:
        first_severity = sum(1 for f in first_analysis["findings"] if f["severity"] == "high")
        last_severity = sum(1 for f in last_analysis["findings"] if f["severity"] == "high")
        if last_severity > first_severity:
            trend = "declining"  # Kötüleşiyor
        elif last_severity < first_severity:
            trend = "improving"  # İyileşiyor
    
    return {
        "patient_id": patient_id,
        "patient_name": patient.full_name,
        "patient_tc_no": patient.tc_no,
        "date_of_birth": patient.date_of_birth,
        "gender": patient.gender,
        "analyses": analyses,
        "statistics": {
            "total_analyses": total_analyses,
            "total_findings": total_findings,
            "average_findings_per_analysis": round(total_findings / total_analyses, 2) if total_analyses > 0 else 0,
            "weighted_severity_score": weighted_score,
            "disease_distribution": disease_map,
            "trend": trend,
            "last_analysis_date": last_analysis["analyzed_at"] if last_analysis else None,
            "first_analysis_date": first_analysis["analyzed_at"] if first_analysis else None
        }
    }


def classify_severity(condition: str) -> str:
    """Hastalık türüne göre önem derecesi belirler."""
    condition_lower = (condition or "").lower()
    if "derin" in condition_lower or "deep" in condition_lower or "lezyon" in condition_lower or "lesion" in condition_lower:
        return "high"
    elif "çürük" in condition_lower or "caries" in condition_lower or "gömülü" in condition_lower or "impacted" in condition_lower:
        return "medium"
    else:
        return "low"


# --- 6C. DASHBOARD İSTATİSTİKLERİ (DASHBOARD STATS) ---
@app.get("/api/dashboard-stats")
def get_dashboard_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Dashboard için gelişmiş istatistikler döner:
    - Zaman serisi değişimleri (bugün vs dün, bu hafta vs geçen hafta)
    - Haftalık bar grafik verisi
    - Hastalık dağılımı (pie chart)
    """
    uid = current_user.id
    
    from datetime import timedelta
    
    today = datetime.utcnow().date()
    yesterday = today - timedelta(days=1)
    
    # Bu haftanın başlangıcı (Pazartesi)
    days_since_monday = today.weekday()
    this_week_start = today - timedelta(days=days_since_monday)
    this_week_end = this_week_start + timedelta(days=7)
    
    # Geçen haftanın başlangıcı
    last_week_start = this_week_start - timedelta(days=7)
    last_week_end = this_week_start
    
    # --- 1. ZAMAN SERİSİ VERİLERİ ---
    
    # Bugünün analizleri
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())
    
    today_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid,
        Analysis.analyzed_at >= today_start,
        Analysis.analyzed_at <= today_end
    ).count()
    
    # Dünün analizleri
    yesterday_start = datetime.combine(yesterday, datetime.min.time())
    yesterday_end = datetime.combine(yesterday, datetime.max.time())
    
    yesterday_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid,
        Analysis.analyzed_at >= yesterday_start,
        Analysis.analyzed_at <= yesterday_end
    ).count()
    
    # Bu haftanın analizleri
    this_week_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid,
        Analysis.analyzed_at >= datetime.combine(this_week_start, datetime.min.time()),
        Analysis.analyzed_at < datetime.combine(this_week_end, datetime.min.time())
    ).count()
    
    # Geçen haftanın analizleri
    last_week_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid,
        Analysis.analyzed_at >= datetime.combine(last_week_start, datetime.min.time()),
        Analysis.analyzed_at < datetime.combine(last_week_end, datetime.min.time())
    ).count()
    
    # Toplam analiz sayısı
    total_analyses = db.query(Analysis).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid
    ).count()
    
    # Bugün kayıtlı benzersiz hastalar
    today_unique_patients = db.query(Patient.id).join(
        XRay, Patient.id == XRay.patient_id
    ).filter(
        XRay.technician_id == uid,
        XRay.uploaded_at >= datetime.combine(today, datetime.min.time()),
        XRay.uploaded_at <= datetime.combine(today, datetime.max.time())
    ).distinct().count()
    
    # Bu haftada kayıtlı benzersiz hastalar
    this_week_unique_patients = db.query(Patient.id).join(
        XRay, Patient.id == XRay.patient_id
    ).filter(
        XRay.technician_id == uid,
        XRay.uploaded_at >= datetime.combine(this_week_start, datetime.min.time()),
        XRay.uploaded_at < datetime.combine(this_week_end, datetime.min.time())
    ).distinct().count()
    
    # Geçen haftada kayıtlı benzersiz hastalar
    last_week_unique_patients = db.query(Patient.id).join(
        XRay, Patient.id == XRay.patient_id
    ).filter(
        XRay.technician_id == uid,
        XRay.uploaded_at >= datetime.combine(last_week_start, datetime.min.time()),
        XRay.uploaded_at < datetime.combine(last_week_end, datetime.min.time())
    ).distinct().count()
    
    # Toplam benzersiz hastalar
    total_unique_patients = db.query(Patient).filter(
        Patient.registered_by_id == uid
    ).count()
    
    # Yüzdelik değişim hesaplama
    def calculate_percentage_change(current, previous):
        if previous == 0:
            return 0 if current == 0 else 100
        return round((current - previous) / previous * 100, 2)
    
    analyses_change = calculate_percentage_change(this_week_analyses, last_week_analyses)
    patients_change = calculate_percentage_change(this_week_unique_patients, last_week_unique_patients)
    
    # --- 2. HAFTALıK BAR GRAFİK VERİSİ (SON 7 GÜN) ---
    
    weekly_data = []
    day_names = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
    
    for i in range(7):
        day = this_week_start + timedelta(days=i)
        day_start = datetime.combine(day, datetime.min.time())
        day_end = datetime.combine(day, datetime.max.time())
        
        day_analyses = db.query(Analysis).join(
            XRay, Analysis.xray_id == XRay.id
        ).filter(
            XRay.technician_id == uid,
            Analysis.analyzed_at >= day_start,
            Analysis.analyzed_at <= day_end
        ).count()
        
        weekly_data.append({
            "name": day_names[i],
            "uv": day_analyses
        })
    
    # --- 3. HASTALIK DAĞILIMI (PIE CHART) ---
    
    # ToothFinding tablosundan bireysel bulguları say (analiz başına değil, bulgu başına)
    all_findings = db.query(ToothFinding).join(
        Analysis, ToothFinding.analysis_id == Analysis.id
    ).join(
        XRay, Analysis.xray_id == XRay.id
    ).filter(
        XRay.technician_id == uid
    ).all()
    
    # Her bulguyu doğru kategoriye ata
    disease_counts = {
        'Çürük': 0,
        'Derin Çürük': 0,
        'Gömülü Diş': 0,
        'Lezyon': 0
    }
    
    for finding in all_findings:
        ft = (finding.finding_type or "").lower().strip()
        # Önce spesifik (uzun) eşleşmeleri kontrol et, sonra genel olanları
        if 'derin' in ft or 'deep' in ft:
            disease_counts['Derin Çürük'] += 1
        elif 'çürük' in ft or 'caries' in ft or 'decay' in ft:
            disease_counts['Çürük'] += 1
        elif 'gömülü' in ft or 'impacted' in ft:
            disease_counts['Gömülü Diş'] += 1
        elif 'lezyon' in ft or 'lesion' in ft:
            disease_counts['Lezyon'] += 1
    
    # Renk palette'i
    colors = {
        'Çürük': '#0D9488',
        'Derin Çürük': '#14B8A6',
        'Gömülü Diş': '#0A2540',
        'Lezyon': '#64748B'
    }
    
    # Hastalık dağılımını pie chart için hazırla
    disease_distribution = []
    for disease, count in disease_counts.items():
        if count > 0:
            disease_distribution.append({
                "name": disease,
                "value": count,
                "fill": colors[disease]
            })
    
    # Hiç hastalık kaydı yoksa tüm kategorileri 0 değeriyle göster
    if not disease_distribution:
        disease_distribution = [
            {
                "name": disease,
                "value": 0,
                "fill": colors[disease]
            }
            for disease in disease_counts.keys()
        ]
    
    # --- RESPONSE ---
    
    return {
        "time_series": {
            "total_analyses": total_analyses,
            "today_analyses": today_analyses,
            "total_unique_patients": total_unique_patients,
            "analyses_change_percentage": analyses_change,
            "patients_change_percentage": patients_change,
            "average_processing_time_ms": 0  # Resimlerde gerekirse
        },
        "weekly_data": weekly_data,
        "disease_distribution": disease_distribution
    }


# --- 7. ANALİZ KAYDET ---
@app.post("/api/save-analysis")
def save_analysis(analysis_data: SaveAnalysisRequest = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Yapılan analiz sonucunu veritabanına kaydeder
    - Yeni hasta kaydı oluşturur (veya var olan hastayı bulur)
    - XRay kaydı oluşturur
    - Analysis kaydı oluşturur
    - Diş bulguları kaydeder
    """
    uid = current_user.id
    
    if not analysis_data:
        raise HTTPException(status_code=400, detail="Analiz verisi gereklidir.")
    
    # Kullanıcı kontrolü
    user = db.query(User).filter(User.id == uid).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    
    try:
        # 1. Hasta kaydını ara veya oluştur
        patient = None
        if analysis_data.patient_tc_no:
            patient = db.query(Patient).filter(
                Patient.tc_no == analysis_data.patient_tc_no
            ).first()
        
        if not patient:
            patient = Patient(
                full_name=analysis_data.patient_name,
                tc_no=analysis_data.patient_tc_no,
                date_of_birth=analysis_data.patient_birth_date,
                gender=analysis_data.patient_gender,
                registered_by_id=uid
            )
            db.add(patient)
            db.flush()  # Hasta ID'sini almak için
        
        # 2. XRay kaydı oluştur
        xray = XRay(
            patient_id=patient.id,
            technician_id=uid,
            raw_image_path=analysis_data.image_path or f"analysis_{patient.id}_{datetime.utcnow().timestamp()}",
            file_type=analysis_data.file_type,
            status="tamamlandı"
        )
        db.add(xray)
        db.flush()
        
        # 3. Analiz kaydı oluştur
        analysis = Analysis(
            xray_id=xray.id,
            fdi_numbers=analysis_data.fdi_numbers or "",
            detected_diseases=analysis_data.detected_diseases,
            doctor_notes=analysis_data.doctor_notes,
            processing_time_ms=analysis_data.processing_time_ms,
            analyzed_at=datetime.utcnow()
        )
        db.add(analysis)
        db.flush()
        
        # 4. Diş bulguları kaydı oluştur
        if analysis_data.results:
            for result in analysis_data.results:
                tooth_finding = ToothFinding(
                    analysis_id=analysis.id,
                    finding_type=result.condition,
                    fdi_number=result.fdi_number,
                    confidence_score=round(result.confidence)  # Zaten 0-100 arası tam sayı
                )
                db.add(tooth_finding)
        
        # Tümünü kaydet
        db.commit()
        db.refresh(analysis)
        
        return {
            "status": "success",
            "message": "Analiz başarıyla kaydedildi",
            "analysis_id": analysis.id,
            "patient_id": patient.id,
            "xray_id": xray.id
        }
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Analiz kaydedilirken hata oluştu: {str(e)}")


@app.post("/api/analyze")
async def analyze(
    file: UploadFile = File(...),
    patient_id: int | None = Form(None),
    patient_name: str | None = Form(None),
    patient_tc_no: str | None = Form(None),
    patient_birth_date: str | None = Form(None),
    patient_gender: str | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Yüklenen röntgeni kaydeder, AI modelini çalıştırır, bulguları veritabanına kaydeder ve sonuçları döner.
    Kota kontrolü ve artırımı veritabanı üzerinden yapılır.
    """
    uid = current_user.id

    # ─── Kota Kontrolü ───
    # Güncel kota bilgisi için DB'den tekrar oku
    current_user = db.query(User).filter(User.id == uid).first()

    pt = current_user.plan_type or "free"
    total_q = current_user.total_quota if current_user.total_quota is not None else PLAN_CONFIG.get(pt, PLAN_CONFIG["free"])["quota"]
    used_q = current_user.used_quota or 0
    if used_q >= total_q:
        raise HTTPException(
            status_code=403,
            detail="Analiz hakkınız dolmuştur. Devam etmek için planınızı yükseltin."
        )

    if ai_engine is None:
        raise HTTPException(status_code=500, detail="AI engine not available on server.")

    # Dosya tipi kontrolü (sadece resim kabul et)
    allowed_types = {"image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff"}
    if file.content_type and file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Geçersiz dosya tipi. Sadece JPEG, PNG, WebP, BMP veya TIFF yüklenebilir.")

    # Dosyayı kaydet
    ext = (file.filename or "xray.jpg").split('.')[-1]
    timestamp = int(time.time() * 1000)
    filename = f"xray_user{uid}_patient{patient_id or 'unknown'}_{timestamp}.{ext}"
    save_path = os.path.join("results", filename)
    try:
        with open(save_path, "wb") as out_file:
            shutil.copyfileobj(file.file, out_file)
    finally:
        file.file.close()

    # AI modelini çalıştır
    ai_start_time = time.time()
    try:
        analysis_result = ai_engine.rontgen_analiz_et(save_path, filename)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI analizi sırasında hata: {str(e)}")
    ai_elapsed_ms = int((time.time() - ai_start_time) * 1000)

    # Veritabanına kaydetme
    try:
        # Hasta
        patient = None
        if patient_id:
            patient = db.query(Patient).filter(Patient.id == patient_id).first()

        # TC ile mevcut hastayı ara
        if not patient and patient_tc_no:
            patient = db.query(Patient).filter(Patient.tc_no == patient_tc_no).first()

        if not patient:
            patient = Patient(
                full_name=patient_name.strip() if patient_name and patient_name.strip() else f"Unknown_{timestamp}",
                tc_no=patient_tc_no if patient_tc_no else None,
                date_of_birth=patient_birth_date if patient_birth_date else None,
                gender=patient_gender if patient_gender else None,
                registered_by_id=uid
            )
            db.add(patient)
            db.flush()

        # XRay kaydı
        xray = XRay(
            patient_id=patient.id,
            technician_id=uid,
            raw_image_path=f"results/{filename}",
            file_type=ext,
            status="tamamlandı"
        )
        db.add(xray)
        db.flush()

        # Analysis kaydı
        # Annotated image'i diske kaydet
        annotated_img_path = ""
        annotated_b64 = analysis_result.get("annotated_image", "")
        if annotated_b64:
            import base64 as b64mod
            b64_data = annotated_b64.split(",", 1)[-1] if "," in annotated_b64 else annotated_b64
            annotated_filename = f"annotated_{filename}"
            annotated_save_path = os.path.join("results", annotated_filename)
            with open(annotated_save_path, "wb") as af:
                af.write(b64mod.b64decode(b64_data))
            annotated_img_path = f"results/{annotated_filename}"

        analysis = Analysis(
            xray_id=xray.id,
            fdi_numbers=analysis_result.get("fdi_str", ""),
            detected_diseases=analysis_result.get("hastalik_str", ""),
            processed_image_path=annotated_img_path,
            doctor_notes=None,
            processing_time_ms=ai_elapsed_ms,
            analyzed_at=datetime.utcnow()
        )
        db.add(analysis)
        db.flush()

        # ===== HAM AI VERİSİNİ KONSOLA BAS =====
        raw_detections = analysis_result.get("detections", [])
        print("=" * 60)
        print("AI SONUCLARI (HAM VERİ):")
        print(f"  Toplam bulgu sayısı: {len(raw_detections)}")
        print(f"  analysis_result anahtarları: {list(analysis_result.keys())}")
        for i, det in enumerate(raw_detections[:3]):
            print(f"  --- Bulgu {i+1} ---")
            for key, val in det.items():
                print(f"    '{key}': {repr(val)} (tip: {type(val).__name__})")
        print("=" * 60)

        # Diş bulguları kaydet
        for det in raw_detections:
            # ---- FINDING TYPE (Hastalık Türü) ----
            # AI engine'den gelebilecek TÜM olası anahtarları dene
            finding_type = None
            for key in ["condition", "label", "class_name", "finding_type", "disease", "severity", "type"]:
                val = det.get(key)
                if val and isinstance(val, str) and val.strip():
                    finding_type = val.strip()
                    break
            if not finding_type:
                finding_type = "Bilinmeyen Bulgu"

            # ---- FDI NUMBER (Diş Numarası) ----
            fdi_int = None
            for key in ["fdi", "fdi_number", "tooth_id", "number", "tooth_number"]:
                val = det.get(key)
                if val is not None:
                    digits = "".join(filter(str.isdigit, str(val)))
                    if digits:
                        fdi_int = int(digits)
                        break
            # Fallback: "tooth" stringinden çıkar (ör: "Diş 18" → 18)
            if fdi_int is None:
                tooth_str = str(det.get("tooth", ""))
                digits = "".join(filter(str.isdigit, tooth_str))
                if digits:
                    fdi_int = int(digits)

            # ---- CONFIDENCE SCORE ----
            raw_conf = det.get("confidence", det.get("confidence_score", det.get("score", 0)))
            conf_score = int(raw_conf) if raw_conf else 0

            print(f"  [KAYIT] finding_type='{finding_type}', fdi={fdi_int}, conf={conf_score}")

            tooth_finding = ToothFinding(
                analysis_id=analysis.id,
                finding_type=finding_type,
                fdi_number=fdi_int,
                confidence_score=conf_score
            )
            db.add(tooth_finding)

        db.commit()
        db.refresh(analysis)

        # ─── Kota Artırımı: başarılı analiz sonrası used_quota +1 ───
        current_user.used_quota = (current_user.used_quota or 0) + 1
        db.commit()

        # ─── Analiz Tamamlandı Bildirim E-postası ───
        try:
            finding_count = len(raw_detections)
            send_analysis_complete_email(
                to_email=current_user.email,
                doctor_name=current_user.full_name or "Doktor",
                patient_name=patient.full_name or "Bilinmeyen",
                finding_count=finding_count,
                analysis_id=analysis.id,
            )
        except Exception as mail_err:
            print(f"[EMAIL] Analiz bildirim e-postası gönderilemedi: {mail_err}")

        return {
            "status": "success",
            "message": "Analiz tamamlandı ve kaydedildi",
            "analysis_id": analysis.id,
            "patient_id": patient.id,
            "xray_id": xray.id,
            "detections": analysis_result.get("detections", []),
            "processed_image_url": analysis_result.get("islenmis_resim_url"),
            "annotated_image": analysis_result.get("annotated_image"),
            "plan_info": build_plan_info(current_user),
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Analiz kaydedilirken hata: {str(e)}")


# --- ANALYSIS DETAIL (Analiz Detay) ---
@app.get("/api/analysis-detail")
def get_analysis_detail(request: Request, patient_id: int = None, analysis_id: int = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Hasta veya analiz ID'sine göre son analiz detayını döner.
    Bulgular, annotated görüntü, hekim notları dahil.
    """
    analysis = None
    patient = None

    if analysis_id:
        analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
        # Yetki kontrolü: analiz bu kullanıcıya mı ait?
        if analysis and analysis.xray:
            patient_owner = db.query(Patient).filter(Patient.id == analysis.xray.patient_id).first()
            if patient_owner and patient_owner.registered_by_id != current_user.id:
                raise HTTPException(status_code=403, detail="Bu analize erişim yetkiniz yok.")
    elif patient_id:
        patient = db.query(Patient).filter(Patient.id == patient_id).first()
        if patient and patient.xrays:
            # En son XRay'in analizini al
            latest_xray = db.query(XRay).filter(
                XRay.patient_id == patient_id
            ).order_by(XRay.uploaded_at.desc()).first()
            if latest_xray:
                analysis = latest_xray.analysis
    else:
        raise HTTPException(status_code=400, detail="patient_id veya analysis_id gereklidir.")

    if not analysis:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")

    # Hasta bilgisini al
    xray = analysis.xray
    if not patient and xray:
        patient = xray.patient

    # Annotated image - diske kaydedilmişse URL olarak dön, yoksa boş
    base_url = str(request.base_url).rstrip("/")
    annotated_image_url = None
    if analysis.processed_image_path:
        annotated_image_url = f"{base_url}/{analysis.processed_image_path}"

    # Raw image URL
    raw_image_url = None
    if xray and xray.raw_image_path:
        raw_image_url = f"{base_url}/{xray.raw_image_path}"

    # Bulgular
    findings = []
    for tf in analysis.tooth_findings:
        condition_lower = (tf.finding_type or "").lower()
        # Derin Çürük & Lezyon → high, Çürük & Gömülü Diş → medium, diğer → low
        if "derin" in condition_lower or "deep" in condition_lower or "lezyon" in condition_lower or "lesion" in condition_lower:
            severity = "high"
        elif "çürük" in condition_lower or "caries" in condition_lower or "gömülü" in condition_lower or "impacted" in condition_lower:
            severity = "medium"
        else:
            severity = "low"
        findings.append({
            "tooth": f"Diş {tf.fdi_number}" if tf.fdi_number else "Diş ??",
            "condition": tf.finding_type or "Bilinmeyen",
            "confidence": tf.confidence_score or 0,
            "severity": severity,
            "fdi_number": tf.fdi_number
        })

    return {
        "analysis_id": analysis.id,
        "patient_id": patient.id if patient else None,
        "patient_name": patient.full_name if patient else "Bilinmeyen",
        "patient_tc_no": patient.tc_no if patient else None,
        "patient_birth_date": patient.date_of_birth if patient else None,
        "patient_gender": patient.gender if patient else None,
        "fdi_numbers": analysis.fdi_numbers,
        "detected_diseases": analysis.detected_diseases,
        "doctor_notes": analysis.doctor_notes or "",
        "analyzed_at": analysis.analyzed_at.isoformat() if analysis.analyzed_at else None,
        "annotated_image_url": annotated_image_url,
        "raw_image_url": raw_image_url,
        "findings": findings
    }


# --- UPDATE DOCTOR NOTES ---
class UpdateNotesRequest(BaseModel):
    analysis_id: int
    doctor_notes: str = ""

@app.post("/api/update-notes")
def update_doctor_notes(data: UpdateNotesRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Hekim notlarını günceller."""
    analysis = db.query(Analysis).filter(Analysis.id == data.analysis_id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı.")
    analysis.doctor_notes = sanitize(data.doctor_notes)
    db.commit()
    return {"status": "success", "message": "Hekim notları güncellendi."}


# ─────────────────────────────────────────────
# DELETE ENDPOINTLERİ
# ─────────────────────────────────────────────

# --- HASTA GÜNCELLEME ---
class PatientUpdateRequest(BaseModel):
    full_name: str | None = None
    tc_no: str | None = None
    date_of_birth: str | None = None
    gender: str | None = None

@app.put("/api/patients/{patient_id}")
def update_patient(patient_id: int, data: PatientUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Hasta bilgilerini günceller."""
    patient = db.query(Patient).filter(
        Patient.id == patient_id,
        Patient.registered_by_id == current_user.id
    ).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Hasta bulunamadı veya yetkiniz yok.")

    if data.full_name is not None:
        patient.full_name = sanitize(data.full_name)
    if data.tc_no is not None:
        if len(data.tc_no) != 11 or not data.tc_no.isdigit():
            raise HTTPException(status_code=400, detail="TC Kimlik No 11 haneli olmalıdır.")
        patient.tc_no = data.tc_no
    if data.date_of_birth is not None:
        patient.date_of_birth = sanitize(data.date_of_birth)
    if data.gender is not None:
        patient.gender = sanitize(data.gender)
    
    db.commit()
    db.refresh(patient)
    return {"message": "Hasta başarıyla güncellendi", "patient": patient}


# ============================================================================
# RANDEVU ENDPOINTS
# ============================================================================

# Randevu oluşturmak için Pydantic modeli
class AppointmentCreateRequest(BaseModel):
    patient_id: int
    appointment_date: str  # ISO format: "2026-05-10T14:30:00"
    notes: str | None = None

class AppointmentUpdateRequest(BaseModel):
    status: str | None = None  # pending, completed, cancelled
    notes: str | None = None

@app.post("/api/appointments")
def create_appointment(
    data: AppointmentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Yeni randevu oluştur (Hekim tarafından).
    
    - patient_id: Hastanın ID'si
    - appointment_date: Randevu tarihi (ISO format: "2026-05-10T14:30:00")
    - notes: Notlar (opsiyonel)
    """
    
    # Hastanın varlığını kontrol et
    patient = db.query(Patient).filter(Patient.id == data.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Hasta bulunamadı.")
    
    # Tarih doğrulama
    try:
        appointment_date = datetime.fromisoformat(data.appointment_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Geçersiz tarih formatı. ISO format kullanın: 2026-05-10T14:30:00")
    
    # Geçmiş tarih kontrolü
    if appointment_date < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Geçmişe randevu atanamaz.")
    
    # Randevu oluştur
    appointment = Appointment(
        doctor_id=current_user.id,
        patient_id=data.patient_id,
        appointment_time=appointment_date,
        notes=sanitize(data.notes) if data.notes else None
    )
    
    db.add(appointment)
    db.commit()
    db.refresh(appointment)
    
    return {
        "message": "Randevu başarıyla oluşturuldu",
        "appointment": {
            "id": appointment.id,
            "patient_id": appointment.patient_id,
            "appointment_date": appointment.appointment_time.isoformat(),
            "status": appointment.status,
            "notes": appointment.notes,
            "created_at": appointment.created_at.isoformat()
        }
    }

@app.get("/api/appointments")
def get_appointments(
    status: str | None = "pending",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Hekimin randevularını listele.
    
    Query parameters:
    - status: "pending", "completed", "cancelled" (opsiyonel, varsayılan: "pending")
    """
    
    query = db.query(Appointment).filter(Appointment.doctor_id == current_user.id)
    
    if status:
        query = query.filter(Appointment.status == status)
    
    # Tarihe göre sırala (en yakın ilk olsun)
    appointments = query.order_by(Appointment.appointment_time).all()
    
    result = []
    for appt in appointments:
        result.append({
            "id": appt.id,
            "patient_id": appt.patient_id,
            "patient_name": appt.patient.full_name,
            "appointment_date": appt.appointment_time.isoformat(),
            "status": appt.status,
            "notes": appt.notes,
            "created_at": appt.created_at.isoformat()
        })
    
    return result

@app.put("/api/appointments/{appointment_id}")
def update_appointment(
    appointment_id: int,
    data: AppointmentUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Randevuyu güncelle (Hekim tarafından).
    
    - status: "pending", "completed", "cancelled"
    - notes: Notları güncelle (opsiyonel)
    """
    
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == current_user.id
    ).first()
    
    if not appointment:
        raise HTTPException(status_code=404, detail="Randevu bulunamadı veya yetkiniz yok.")
    
    if data.status:
        if data.status not in ["pending", "completed", "cancelled"]:
            raise HTTPException(status_code=400, detail="Geçersiz status: pending, completed, cancelled olmalıdır.")
        appointment.status = data.status
    
    if data.notes is not None:
        appointment.notes = sanitize(data.notes)
    
    appointment.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(appointment)
    
    return {
        "message": "Randevu başarıyla güncellendi",
        "appointment": {
            "id": appointment.id,
            "patient_id": appointment.patient_id,
            "patient_name": appointment.patient.full_name,
            "appointment_date": appointment.appointment_time.isoformat(),
            "status": appointment.status,
            "notes": appointment.notes,
            "updated_at": appointment.updated_at.isoformat()
        }
    }

@app.delete("/api/appointments/{appointment_id}")
def delete_appointment(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Randevuyu iptal et/sil (Hekim tarafından)."""
    
    appointment = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == current_user.id
    ).first()
    
    if not appointment:
        raise HTTPException(status_code=404, detail="Randevu bulunamadı veya yetkiniz yok.")
    
    db.delete(appointment)
    db.commit()
    
    return {"message": "Randevu başarıyla silindi"}

    db.commit()
    db.refresh(patient)
    return {"status": "success", "message": "Hasta bilgileri güncellendi."}


@app.delete("/api/patients/{patient_id}")
def delete_patient(patient_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Hastayı ve bağlı tüm XRay/Analiz/Bulgu kayıtlarını siler (cascade)."""
    patient = db.query(Patient).filter(
        Patient.id == patient_id,
        Patient.registered_by_id == current_user.id
    ).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Hasta bulunamadı veya yetkiniz yok.")
    db.delete(patient)
    db.commit()
    return {"status": "success", "message": "Hasta ve ilişkili tüm kayıtlar silindi."}


@app.delete("/api/analyses/{analysis_id}")
def delete_analysis(analysis_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Analiz kaydını ve bağlı bulguları siler."""
    analysis = db.query(Analysis).join(XRay, Analysis.xray_id == XRay.id).filter(
        Analysis.id == analysis_id,
        XRay.technician_id == current_user.id
    ).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analiz bulunamadı veya yetkiniz yok.")
    db.delete(analysis)
    db.commit()
    return {"status": "success", "message": "Analiz kaydı silindi."}


@app.delete("/api/xrays/{xray_id}")
def delete_xray(xray_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """XRay kaydını ve bağlı analizini siler."""
    xray = db.query(XRay).filter(
        XRay.id == xray_id,
        XRay.technician_id == current_user.id
    ).first()
    if not xray:
        raise HTTPException(status_code=404, detail="XRay bulunamadı veya yetkiniz yok.")
    db.delete(xray)
    db.commit()
    return {"status": "success", "message": "XRay kaydı silindi."}


# ─────────────────────────────────────────────
# ŞİFRE DEĞİŞTİRME
# ─────────────────────────────────────────────

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@app.post("/api/user/change-password")
def change_password(data: ChangePasswordRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Mevcut şifreyi doğrulayıp yeni şifreye günceller."""
    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="Yeni şifre en az 6 karakter olmalıdır.")

    # Mevcut şifreyi doğrula
    if not sifre_dogrula(data.current_password, current_user.salt, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Mevcut şifreniz hatalı.")

    # Yeni şifreyi hashle
    yeni_tuz = tuz_uret()
    yeni_hash = guvenli_sifre_hashle(data.new_password, yeni_tuz)
    current_user.salt = yeni_tuz
    current_user.hashed_password = yeni_hash
    db.commit()

    return {"status": "success", "message": "Şifreniz başarıyla güncellendi."}


# ─────────────────────────────────────────────
# ADMİN ENDPOINTLERİ
# ─────────────────────────────────────────────

@app.get("/api/admin/stats")
def admin_stats(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Admin paneli için genel istatistikler."""
    total_users = db.query(User).count()
    total_doctors = db.query(User).filter(User.role == "doctor").count()
    total_admins = db.query(User).filter(User.role == "admin").count()
    total_analyses = db.query(Analysis).count()
    total_patients = db.query(Patient).count()
    return {
        "total_users": total_users,
        "total_doctors": total_doctors,
        "total_admins": total_admins,
        "total_analyses": total_analyses,
        "total_patients": total_patients,
    }


@app.get("/api/admin/users")
def admin_list_users(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Tüm kullanıcıları listeler (admin)."""
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "name": u.full_name,
            "email": u.email,
            "clinic_name": u.clinic_name,
            "role": u.role,
            "status": "active" if u.is_active else "inactive",
            "plan_type": u.plan_type or "free",
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]


class AdminUserUpdate(BaseModel):
    status: str | None = None
    role: str | None = None

@app.patch("/api/admin/users/{user_id}")
def admin_update_user(user_id: int, data: AdminUserUpdate, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Kullanıcı durumunu veya rolünü günceller (admin)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    if data.status is not None:
        user.is_active = data.status == "active"
    if data.role is not None:
        user.role = data.role
    db.commit()
    return {"status": "success", "message": "Kullanıcı güncellendi."}


@app.delete("/api/admin/users/{user_id}")
def admin_delete_user(user_id: int, current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    """Kullanıcıyı siler (admin). Admin kendini silemez."""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Kendi hesabınızı silemezsiniz.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    db.delete(user)
    db.commit()
    return {"status": "success", "message": "Kullanıcı silindi."}


# ─────────────────────────────────────────────
# E-POSTA DOĞRULAMA ENDPOİNTLERİ
# ─────────────────────────────────────────────

class VerifyEmailRequest(BaseModel):
    token: str

@app.post("/api/auth/verify-email")
def verify_email(data: VerifyEmailRequest, db: Session = Depends(get_db)):
    """E-posta doğrulama token'ı ile hesabı doğrulanmış olarak işaretler."""
    payload = email_dogrulama_token_dogrula(data.token)
    if not payload:
        raise HTTPException(status_code=400, detail="Doğrulama bağlantısı geçersiz veya süresi dolmuş.")

    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

    if user.email_verified:
        return {"status": "success", "message": "E-posta zaten doğrulanmış."}

    user.email_verified = True
    db.commit()
    return {"status": "success", "message": "E-posta adresiniz başarıyla doğrulandı!"}


class ResendVerificationRequest(BaseModel):
    email: str

@app.post("/api/auth/resend-verification")
def resend_verification(data: ResendVerificationRequest, db: Session = Depends(get_db)):
    """E-posta doğrulama bağlantısını tekrar gönderir."""
    user = db.query(User).filter(User.email == data.email).first()
    # Güvenlik: Kullanıcı yoksa bile aynı mesajı döndür
    if not user:
        return {"status": "success", "message": "Doğrulama bağlantısı gönderildi."}

    if user.email_verified:
        return {"status": "success", "message": "E-posta zaten doğrulanmış."}

    verification_token = email_dogrulama_token_olustur(user.id, user.email)
    send_verification_email(user.email, user.full_name, verification_token)
    return {"status": "success", "message": "Doğrulama bağlantısı gönderildi."}