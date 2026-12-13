from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

# 1. KULLANICILAR (Doktor, Admin, Teknisyen, Sekreter)
class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    tc_no = Column(String(11), unique=True, index=True, nullable=True)
    full_name = Column(String)
    email = Column(String, unique=True, index=True)
    
    hashed_password = Column(String) 
    salt = Column(String) 
    
    role = Column(String) 
    clinic_name = Column(String, nullable=True)
    phone = Column(String(11), nullable=True)
    profile_image_path = Column(String, nullable=True)

    plan_type = Column(String, default='free')       # 'free', 'standart', 'pro'
    total_quota = Column(Integer, default=3)           # Toplam analiz hakkı
    used_quota = Column(Integer, default=0)             # Kullanılan analiz hakkı
    billing_date = Column(DateTime, nullable=True)      # Faturalandırma başlangıç tarihi

    email_verified = Column(Boolean, default=False)    # E-posta doğrulandı mı?

    is_active = Column(Boolean, default=True) 
    failed_login_attempts = Column(Integer, default=0) 
    locked_until = Column(DateTime, nullable=True)     
    created_at = Column(DateTime, default=datetime.utcnow)

    patient_profile = relationship("Patient", back_populates="user_account", uselist=False, foreign_keys="[Patient.user_id]", cascade="all, delete-orphan")


# 2. HASTALAR 
class Patient(Base):
    __tablename__ = "patients"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True) 
    registered_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True) 
    
    full_name = Column(String) 
    tc_no = Column(String, unique=True, nullable=True)
    date_of_birth = Column(String, nullable=True)
    gender = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user_account = relationship("User", foreign_keys=[user_id], back_populates="patient_profile")
    xrays = relationship("XRay", back_populates="patient", cascade="all, delete-orphan")


# 3. RÖNTGENLER
class XRay(Base):
    __tablename__ = "xrays"
    
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"))
    technician_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True) 
    doctor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)     
    
    raw_image_path = Column(String) 
    file_type = Column(String, default='jpg') 
    status = Column(String, default="bekliyor") 
    uploaded_at = Column(DateTime, default=datetime.utcnow)

    patient = relationship("Patient", back_populates="xrays")
    analysis = relationship("Analysis", back_populates="xray", uselist=False, cascade="all, delete-orphan")


# 4. ANALİZLER
class Analysis(Base):
    __tablename__ = "analyses"
    
    id = Column(Integer, primary_key=True, index=True)
    xray_id = Column(Integer, ForeignKey("xrays.id", ondelete="CASCADE"))
    
    fdi_numbers = Column(String) 
    detected_diseases = Column(String) 
    processed_image_path = Column(String) 
    doctor_notes = Column(Text, nullable=True) 
    processing_time_ms = Column(Integer, nullable=True) 
    analyzed_at = Column(DateTime, default=datetime.utcnow)

    xray = relationship("XRay", back_populates="analysis")
    tooth_findings = relationship("ToothFinding", back_populates="analysis", cascade="all, delete-orphan") 


# 5. DİŞ BULGULARI 
class ToothFinding(Base):
    __tablename__ = "tooth_findings"

    id = Column(Integer, primary_key=True, index=True)
    analysis_id = Column(Integer, ForeignKey("analyses.id", ondelete="CASCADE"), nullable=False)
    
    finding_type = Column(String, nullable=False, index=True) 
    fdi_number = Column(Integer, nullable=True)
    confidence_score = Column(Integer, nullable=True)  # 0-100 arası tam sayı veya Float
    created_at = Column(DateTime, default=datetime.utcnow)

    analysis = relationship("Analysis", back_populates="tooth_findings")


# 6. RANDEVULAR
class Appointment(Base):
    __tablename__ = "appointments"
    
    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"))
    
    appointment_time = Column(DateTime, nullable=False, index=True)
    notes = Column(Text, nullable=True)
    status = Column(String, default="pending")  # pending, completed, cancelled
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    doctor = relationship("User", foreign_keys=[doctor_id])
    patient = relationship("Patient", foreign_keys=[patient_id])


# 7. ŞİFRE SIFIRLAMA (OTP-TABANLI)
class PasswordReset(Base):
    __tablename__ = "password_resets"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, index=True, nullable=False)  # İçin arama optimizasyonu
    otp_code = Column(String(6), nullable=False)  # 6 haneli OTP
    is_used = Column(Boolean, default=False)  # OTP kullanıldı mı?
    created_at = Column(DateTime, default=datetime.utcnow)
    expires_at = Column(DateTime, nullable=False)  # Geçerlilik süresi (varsayılan: +15 dakika)
    
    # İndeks: Aktif kodları hızlı bulma
    __table_args__ = (
        # Composite index: email + is_used + expires_at
        # Bu index, expired veya used olmayan kodları hızlı filtrelemek için
    )