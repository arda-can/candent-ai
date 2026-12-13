import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), "api-example", ".env"))

print("⚙️ Veritabanı inşa süreci başlatılıyor...")

# Bağlantı bilgileri api-example/.env dosyasından gelir.
DB_URL = os.environ.get("DATABASE_URL")
if not DB_URL:
    raise RuntimeError("DATABASE_URL ayarı bulunamadı. Web/api-example/.env dosyasını kontrol edin.")
engine = create_engine(DB_URL)

base_dir = os.path.dirname(os.path.abspath(__file__))
sql_file_path = os.path.join(base_dir, "..", "SQL", "init_db.sql")

try:
    if not os.path.exists(sql_file_path):
        print(f"❌ HATA: SQL dosyası bulunamadı! Aranan yol: {sql_file_path}")
    else:
        with open(sql_file_path, "r", encoding="utf-8") as file:
            sql_script = file.read()

        with engine.begin() as connection:
            connection.execute(text(sql_script))
            
        print("✅ HARİKA! Eski tablolar temizlendi, yeni veritabanı (DentexDB) mimarisi otomatik olarak kuruldu!")
    
except Exception as e:
    print(f"❌ Veritabanı kurulurken bir hata oluştu: {e}")