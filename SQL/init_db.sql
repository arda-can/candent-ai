-- 1. ADIM: ESKİ TABLOLARI ZORLA SİL
DROP TABLE IF EXISTS tooth_findings CASCADE;
DROP TABLE IF EXISTS analyses CASCADE;
DROP TABLE IF EXISTS xrays CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS patients CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- KULLANICILAR (Doktorlar ve Adminler)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    tc_no VARCHAR(11) UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    salt VARCHAR(64),
    role VARCHAR(20) DEFAULT 'doctor',
    clinic_name VARCHAR(200),
    phone VARCHAR(11),
    profile_image_path VARCHAR(500),
    plan_type VARCHAR(20) DEFAULT 'free',
    total_quota INTEGER DEFAULT 3,
    used_quota INTEGER DEFAULT 0,
    billing_date TIMESTAMP WITHOUT TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP WITHOUT TIME ZONE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- HASTALAR
CREATE TABLE patients (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    registered_by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    full_name VARCHAR(100) NOT NULL,
    tc_no VARCHAR(11) UNIQUE,
    date_of_birth VARCHAR(20),
    gender VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- RÖNTGENLER
CREATE TABLE xrays (
    id SERIAL PRIMARY KEY,
    patient_id INTEGER REFERENCES patients(id) ON DELETE CASCADE,
    technician_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    doctor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    raw_image_path TEXT NOT NULL,
    file_type VARCHAR(10) DEFAULT 'jpg',
    status VARCHAR(20) DEFAULT 'bekliyor',
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- AI ANALİZ SONUÇLARI
CREATE TABLE analyses (
    id SERIAL PRIMARY KEY,
    xray_id INTEGER REFERENCES xrays(id) ON DELETE CASCADE,
    fdi_numbers TEXT,
    detected_diseases TEXT,
    processed_image_path TEXT,
    doctor_notes TEXT,
    processing_time_ms INTEGER,
    analyzed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- DİŞ BAZLI DETAYLI BULGULAR
CREATE TABLE tooth_findings (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER REFERENCES analyses(id) ON DELETE CASCADE,
    finding_type VARCHAR(100) NOT NULL,
    fdi_number INTEGER,
    confidence_score INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- RANDEVULAR
CREATE TABLE appointments (
    id SERIAL PRIMARY KEY,
    doctor_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    patient_id INTEGER REFERENCES patients(id) ON DELETE CASCADE,
    appointment_time TIMESTAMP NOT NULL,
    procedure_type VARCHAR(100),
    status VARCHAR(20) DEFAULT 'bekliyor',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- İNDEKSLER
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_tooth_fdi ON tooth_findings(fdi_number);
CREATE INDEX idx_tooth_finding_type ON tooth_findings(finding_type);
CREATE INDEX idx_xrays_patient ON xrays(patient_id);
CREATE INDEX idx_xrays_technician ON xrays(technician_id);
CREATE INDEX idx_analyses_xray ON analyses(xray_id);
CREATE INDEX idx_appointments_doctor ON appointments(doctor_id);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);