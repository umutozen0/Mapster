import { useState, useEffect } from "react";
import { getAllPoints } from "../api/pointsApi";
import toast from "react-hot-toast";

export default function Popup({ popupData, onSave, onCancel }) {
  const {
    geomType,
    wkt,
    name: initialName,
    editing = false,
    existingImages = [],
    type: initialType,
    parentLineId: initialParentLineId,
  } = popupData;

  const [name, setName] = useState(initialName || "");
  const [kategori, setKategori] = useState(initialType || "B");
  const [files, setFiles] = useState([]);
  const [addEndpoints, setAddEndpoints] = useState(false);
  const [startKategori, setStartKategori] = useState("B");
  const [endKategori, setEndKategori] = useState("B");
  const [keepExistingImages, setKeepExistingImages] = useState(true);
  const [parentLineId, setParentLineId] = useState(initialParentLineId || "");
  const [availableLines, setAvailableLines] = useState([]);

  // LineString'leri yükle (Point ekleme/düzenleme için)
  useEffect(() => {
    const loadLines = async () => {
      if (geomType === "Point") {
        try {
          const allPoints = await getAllPoints();
          const lines = allPoints.filter(
            (p) =>
              p.type === "LineString" &&
              p.dbType === kategori // dbType alanını kullan
          );
          setAvailableLines(lines);
        } catch (error) {
          console.error("LineString'ler yüklenirken hata:", error);
          setAvailableLines([]);
        }
      }
    };

    loadLines();
  }, [geomType, kategori]);

  const handleFiles = (e) => setFiles(Array.from(e.target.files || []));

  // Tip validasyonu
  const validatePointType = async () => {
    if (geomType !== "Point" || !parentLineId || parentLineId === "") {
      return true; // Point değilse veya parent line seçilmemişse validasyon gerek yok
    }

    try {
      const allPoints = await getAllPoints();
      const parentLine = allPoints.find(p => p.id === parseInt(parentLineId));
      
      if (!parentLine) {
        toast.error("Seçilen LineString bulunamadı!");
        return false;
      }

      // Tip uyumsuzluğu kontrolü
      if (parentLine.dbType && parentLine.dbType !== kategori) {
        toast.error(`Hata: ${parentLine.dbType} tipindeki LineString'e ${kategori} tipinde Point eklenemez!`);
        return false;
      }

      return true;
    } catch (error) {
      console.error("Tip validasyon hatası:", error);
      toast.error("Tip kontrolü sırasında hata oluştu!");
      return false;
    }
  };

  const handleSave = async () => {
    // Önce tip validasyonunu yap
    const isValid = await validatePointType();
    if (!isValid) {
      return; // Validasyon başarısızsa kaydetme
    }

    const saveData = {
      name,
      wkt,
      images: files,
      editing,
      existingImages,
      keepExistingImages,
    };

    // Point için tip ve parent line bilgilerini ekle
    if (geomType === "Point") {
      saveData.type = kategori;
      if (parentLineId && parentLineId !== "") {
        saveData.parentLineId = parseInt(parentLineId);
      }
    }

    // LineString için tip bilgisini ekle
    if (geomType === "LineString") {
      saveData.type = kategori;
      saveData.addEndpoints = addEndpoints;
      saveData.startKategori = startKategori;
      saveData.endKategori = endKategori;
    }

    // Polygon için tip bilgisini ekle
    if (geomType === "Polygon") {
      saveData.type = kategori;
    }

    onSave(saveData);
  };

  return (
    <div
      style={{
        position: "absolute",
        top: "18%",
        left: "50%",
        transform: "translateX(-50%)",
        background: "rgba(255,255,255,0.92)",
        padding: 20,
        borderRadius: 16,
        zIndex: 2500,
        width: 420,
        boxShadow: "0 10px 35px rgba(0,0,0,0.25)",
        border: "1px solid #e3e9f1",
        backdropFilter: "blur(8px)",
      }}
    >
      <h3 style={{ margin: 0, marginBottom: 10 }}>
        {geomType || ""} {editing ? "güncelle" : "kaydet"}
      </h3>
      <p style={{ marginTop: 0, color: "#6b7280", fontSize: 13 }}>
        Bir ad girin ve geometrinizi ekleyin.
      </p>

      {/* Ad */}
      <label style={{ fontSize: 12, color: "#475569" }}>Ad</label>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Örn: Nokta-1"
        style={{
          display: "block",
          marginBottom: 12,
          width: "100%",
          padding: "10px 12px",
          borderRadius: 10,
          border: "1px solid #d1d5db",
          outline: "none",
        }}
      />

      {/* Tür seçimi - tüm geometri türleri için */}
      <label style={{ fontSize: 12, color: "#475569" }}>Tür</label>
      <select
        value={kategori}
        onChange={(e) => setKategori(e.target.value)}
        style={{
          display: "block",
          marginBottom: 12,
          width: "100%",
          padding: "10px 12px",
          borderRadius: 10,
          border: "1px solid #d1d5db",
          outline: "none",
          background: "#fff",
        }}
      >
        <option value="A">A</option>
        <option value="B">B</option>
      </select>

      {/* Point için parent LineString seçimi */}
      {geomType === "Point" && availableLines.length > 0 && (
        <>
          <label style={{ fontSize: 12, color: "#475569" }}>
            Bağlı LineString (isteğe bağlı)
          </label>
          <select
            value={parentLineId}
            onChange={(e) => setParentLineId(e.target.value)}
            style={{
              display: "block",
              marginBottom: 12,
              width: "100%",
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #d1d5db",
              outline: "none",
              background: "#fff",
            }}
          >
            <option value="">Seçiniz</option>
            {availableLines.map((line) => (
              <option key={line.id} value={line.id}>
                {line.name || `LineString-${line.id}`} ({line.dbType} tipi)
              </option>
            ))}
          </select>
          
          {/* Tip uyarı mesajı */}
          {parentLineId && (
            <div style={{ 
              fontSize: 11, 
              color: "#059669", 
              marginBottom: 8, 
              padding: "4px 8px", 
              background: "rgba(5, 150, 105, 0.1)", 
              borderRadius: 6,
              border: "1px solid rgba(5, 150, 105, 0.2)"
            }}>
              ✓ Seçilen LineString ile aynı tip ({kategori}) Point eklenecek
            </div>
          )}
        </>
      )}

      {/* Resim yükleme - hem yeni ekleme hem güncelleme için */}
      {(geomType === "Point" || editing) && (
        <>
          <label style={{ fontSize: 12, color: "#475569" }}>
            Resim (isteğe bağlı)
          </label>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFiles}
            style={{ display: "block", marginBottom: 12 }}
          />

          {/* Güncelleme sırasında mevcut resimleri koruma seçeneği */}
          {editing && existingImages && existingImages.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <label
                style={{
                  fontSize: 12,
                  color: "#475569",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <input
                  type="checkbox"
                  checked={keepExistingImages}
                  onChange={(e) => setKeepExistingImages(e.target.checked)}
                />
                Mevcut resimleri koru ({existingImages.length} adet)
              </label>
              {!keepExistingImages && (
                <p
                  style={{
                    fontSize: 11,
                    color: "#ef4444",
                    margin: "4px 0",
                  }}
                >
                  ⚠️ Mevcut resimler silinecek ve sadece yeni yüklediğiniz
                  resimler kalacak
                </p>
              )}

              {/* Mevcut resimleri küçük boyutta göster */}
              <div
                style={{
                  display: "flex",
                  gap: 4,
                  marginTop: 8,
                  flexWrap: "wrap",
                }}
              >
                {existingImages.map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt={`Mevcut-${idx}`}
                    style={{
                      width: 40,
                      height: 30,
                      objectFit: "cover",
                      borderRadius: 4,
                      border: keepExistingImages
                        ? "2px solid #10b981"
                        : "2px solid #ef4444",
                      opacity: keepExistingImages ? 1 : 0.5,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Yeni seçilen dosyaları göster */}
          {files.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <p
                style={{
                  fontSize: 12,
                  color: "#475569",
                  margin: "0 0 4px 0",
                }}
              >
                Yeni seçilen resimler: {files.length} adet
              </p>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {Array.from(files).map((file, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontSize: 11,
                      background: "#f3f4f6",
                      padding: "2px 6px",
                      borderRadius: 4,
                      border: "1px solid #d1d5db",
                    }}
                  >
                    {file.name.length > 15
                      ? file.name.substring(0, 15) + "..."
                      : file.name}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* WKT */}
      <label style={{ fontSize: 12, color: "#475569" }}>WKT</label>
      <input
        type="text"
        value={wkt}
        readOnly
        style={{
          display: "block",
          marginBottom: 16,
          width: "100%",
          background: "#f3f4f6",
          border: "1px dashed #cbd5e1",
          padding: "10px 12px",
          borderRadius: 10,
          color: "#374151",
        }}
      />

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={handleSave}
          style={{
            padding: "10px 14px",
            border: "none",
            borderRadius: 12,
            background: "#0ea5e9",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          {editing ? "Güncelle" : "Kaydet"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: "10px 14px",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            background: "#fff",
            color: "#111827",
            cursor: "pointer",
          }}
        >
          İptal
        </button>
      </div>
    </div>
  );
}