from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
import os

# --- VERİTABANI BAĞLANTI AYARLARI ---
SQLALCHEMY_DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    # Yalnızca yerel geliştirme varsayılanı; gerçek değer .env dosyasından okunur.
    "postgresql+psycopg2://postgres:postgres@localhost:5432/DentexDB"
)

# Engine: Veritabanı ile konuşan ana motor
engine = create_engine(SQLALCHEMY_DATABASE_URL)

# SessionLocal: Oturum fabrikası
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base: Modellerin türetileceği ana sınıf
Base = declarative_base()

# --- VERİTABANI OTURUM YÖNETİCİSİ ---
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()