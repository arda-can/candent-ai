import cv2
import os
import numpy as np
import base64
from ultralytics import YOLO

# Modellerin yollarını belirle
YOLO_DIR = os.path.dirname(os.path.abspath(__file__))
model_hastalik_path = os.path.join(YOLO_DIR, "best.pt")
model_kimlik_path = os.path.join(YOLO_DIR, "toothid_best.pt")

# Modelleri yükle
model_hastalik = YOLO(model_hastalik_path)
model_kimlik = YOLO(model_kimlik_path)

# Etiket, Çeviri ve Risk Haritası
LABEL_MAP = {
    "caries": {"tr": "Çürük", "ascii": "Curuk", "risk": "medium"},
    "deep caries": {"tr": "Derin Çürük", "ascii": "Derin Curuk", "risk": "high"},
    "impacted tooth": {"tr": "Gömülü Diş", "ascii": "Gomulu Dis", "risk": "high"},
    "impacted": {"tr": "Gömülü Diş", "ascii": "Gomulu Dis", "risk": "high"},
    "lesion": {"tr": "Lezyon", "ascii": "Lezyon", "risk": "low"}
}

# Lacivert renk (BGR)
LACIVERT = (130, 0, 0)

# Güvenlik limitleri
MAX_FILE_SIZE_MB = 10
MAX_IMAGE_DIMENSION = 8192  # piksel
MAX_TOOTH_MATCH_DISTANCE = 300  # piksel — bu eşikten uzak dişler "??" olarak kalır


def rontgen_analiz_et(file_location: str, filename: str, output_dir: str = None):
    if output_dir is None:
        output_dir = os.path.join(YOLO_DIR, "results")
    os.makedirs(output_dir, exist_ok=True)

    # Dosya boyutu kontrolü
    file_size_mb = os.path.getsize(file_location) / (1024 * 1024)
    if file_size_mb > MAX_FILE_SIZE_MB:
        return {"status": "error", "message": f"Dosya boyutu çok büyük ({file_size_mb:.1f} MB). Maksimum {MAX_FILE_SIZE_MB} MB.", "detections": [], "annotated_image": ""}

    img = cv2.imread(file_location)
    if img is None:
        return {"status": "error", "message": "Resim okunamadı", "detections": [], "annotated_image": ""}

    h, w = img.shape[:2]

    # Görüntü boyutu kontrolü
    if h > MAX_IMAGE_DIMENSION or w > MAX_IMAGE_DIMENSION:
        return {"status": "error", "message": f"Görüntü boyutu çok büyük ({w}x{h}). Maksimum {MAX_IMAGE_DIMENSION}x{MAX_IMAGE_DIMENSION} piksel.", "detections": [], "annotated_image": ""}

    # ====================================================
    # ADIM 1: GİZLİ DİŞ HARİTASI (toothid_best.pt)
    # Tüm dişleri tespit et ama ekrana ÇİZME (kalabalık olmasın)
    # ====================================================
    sonuclar_kimlik = model_kimlik.predict(file_location, conf=0.10, imgsz=1280, verbose=False)[0]

    fdi_haritasi = []
    for box_k in sonuclar_kimlik.boxes:
        kx1, ky1, kx2, ky2 = box_k.xyxy[0].cpu().numpy().astype(int)
        kmx, kmy = (kx1 + kx2) / 2, (ky1 + ky2) / 2
        label_k = model_kimlik.names[int(box_k.cls)].upper()
        sayi_str = "".join(filter(str.isdigit, label_k))
        if sayi_str:
            fdi_haritasi.append({
                "mx": kmx, "my": kmy,
                "no": sayi_str
            })

    # ====================================================
    # ADIM 2: HASTALIKLARI BUL (best.pt)
    # ====================================================
    sonuclar_hastalik = model_hastalik.predict(file_location, conf=0.10, imgsz=1280, verbose=False)[0]

    detections = []

    # ====================================================
    # ADIM 3: EŞLEŞTİR VE SADECE HASTALIKLARI ÇİZ
    # ====================================================
    for box_h in sonuclar_hastalik.boxes:
        tx1, ty1, tx2, ty2 = box_h.xyxy[0].cpu().numpy().astype(int)
        hmx, hmy = (tx1 + tx2) / 2, (ty1 + ty2) / 2
        raw_label = model_hastalik.names[int(box_h.cls)].lower().strip()

        try:
            conf = float(box_h.conf.item())
        except Exception:
            conf = 0.0

        # --- Hastalık kutusunu en yakın dişle eşleştir (mesafe bazlı) ---
        dis_no = "??"
        min_dist = float('inf')

        for fdi in fdi_haritasi:
            dist = np.sqrt((hmx - fdi["mx"])**2 + (hmy - fdi["my"])**2)
            if dist < min_dist:
                min_dist = dist
                dis_no = fdi["no"]

        # Mesafe eşiği: çok uzak eşleşmeleri reddet
        if min_dist > MAX_TOOTH_MATCH_DISTANCE:
            dis_no = "??"

        # Çeviri
        mapped_data = LABEL_MAP.get(raw_label, {"tr": raw_label.title(), "ascii": raw_label.title(), "risk": "medium"})
        tr_label = mapped_data["tr"]
        ascii_label = mapped_data.get("ascii", tr_label)

        # --- ÇİZİM ---
        # 1. Lacivert ince çerçeve (hastalık kutusu)
        cv2.rectangle(img, (tx1, ty1), (tx2, ty2), LACIVERT, 1)

        # 3. Etiket: "Dis X: Hastalık" kutunun üstüne (ASCII for OpenCV)
        full_text = f"Dis {dis_no}: {ascii_label}"
        (tw, th_t), baseline = cv2.getTextSize(full_text, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
        cv2.rectangle(img, (tx1, ty1 - th_t - baseline - 6), (tx1 + tw + 8, ty1), LACIVERT, -1)
        cv2.putText(img, full_text, (tx1 + 4, ty1 - baseline - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)

        detections.append({
            "bbox": [int(tx1), int(ty1), int(tx2), int(ty2)],
            "tooth": f"Diş {dis_no}",
            "fdi": dis_no,
            "condition": tr_label,
            "confidence": int(conf * 100),
            "severity": mapped_data["risk"]
        })

    # ====================================================
    # ADIM 4: Base64 Dönüşümü
    # ====================================================
    _, buffer = cv2.imencode('.jpg', img)
    img_base64 = base64.b64encode(buffer).decode('utf-8')

    return {
        "status": "success",
        "fdi_str": ", ".join([d["tooth"] for d in detections]),
        "hastalik_str": ", ".join([d["condition"] for d in detections]),
        "rapor_listesi": [f"{d['tooth']}: {d['condition']}" for d in detections],
        "detections": detections,
        "annotated_image": f"data:image/jpeg;base64,{img_base64}"
    }