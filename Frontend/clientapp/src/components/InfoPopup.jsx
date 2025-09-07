import { useState, useEffect } from "react";
import WKT from "ol/format/WKT";
import GeoJSON from "ol/format/GeoJSON"; // ✅ ekledik
import * as turf from "@turf/turf";

const API_HOST = "http://localhost:5282";

export default function InfoPopup({ data, onClose, onEdit, onDelete, onItemClick }) {
  const [wktExpanded, setWktExpanded] = useState(false);
  const [parentLineName, setParentLineName] = useState(null);
  const [modalImage, setModalImage] = useState(null);
  const [computedMetrics, setComputedMetrics] = useState({});

  if (!data) return null;

  const {
    name,
    type,
    wkt,
    metrics,
    images,
    containedGeometries = [],
    dbType,
    parentLineId,
  } = data;

  const prettyNum = (n) =>
    typeof n === "number"
      ? n.toLocaleString(undefined, { maximumFractionDigits: 2 })
      : null;

  // Parent LineString bilgisini yükle
  useEffect(() => {
    const loadParentLine = async () => {
      if (parentLineId) {
        try {
          setParentLineName(`LineString-${parentLineId}`);
        } catch (error) {
          console.error("Parent line bilgisi yüklenirken hata:", error);
        }
      }
    };
    loadParentLine();
  }, [parentLineId]);

  // Eğer backend metrics göndermediyse WKT üzerinden hesapla
  useEffect(() => {
    if (!wkt) return;
    try {
      const format = new WKT();
      const geom = format.readGeometry(wkt, {
        dataProjection: "EPSG:4326",
        featureProjection: "EPSG:4326",
      });

      // ✅ GeoJSON'a çevir
      const geojson = new GeoJSON().writeGeometryObject(geom);

      if (geojson.type === "Polygon" || geojson.type === "MultiPolygon") {
        const area = turf.area(geojson); // m²
        setComputedMetrics({ area });
      } else if (geojson.type === "LineString" || geojson.type === "MultiLineString") {
        const length = turf.length(geojson, { units: "meters" }); // metre
        setComputedMetrics({ length });
      }
    } catch (err) {
      console.error("Ölçüm hesaplanamadı:", err);
    }
  }, [wkt]);

  // Normalize images
  const normalizeImages = (imgs) => {
    if (!imgs) return [];
    if (Array.isArray(imgs)) return imgs;
    if (typeof imgs === "string") {
      try {
        const parsed = JSON.parse(imgs);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
      if (imgs.includes(","))
        return imgs.split(",").map((s) => s.trim()).filter(Boolean);
      return [imgs];
    }
    return [];
  };

  const resolvedImages = normalizeImages(images);

  const resolveSrc = (p) => {
    if (!p) return p;
    if (p.startsWith("http://") || p.startsWith("https://")) return p;
    const path = p.startsWith("/") ? p : `/${p}`;
    return `${API_HOST}${path}`;
  };

  const openImageModal = (src) => {
    setModalImage(src);
  };

  const closeImageModal = () => {
    setModalImage(null);
  };

  return (
    <>
      <div
        style={{
          position: "absolute",
          right: 16,
          top: 80,
          zIndex: 2400,
          width: 500,
          height: 350,
          background: "rgba(17,24,39,0.92)",
          color: "#e5e7eb",
          borderRadius: 16,
          boxShadow: "0 15px 35px rgba(0,0,0,0.35)",
          border: "1px solid rgba(255,255,255,0.08)",
          backdropFilter: "blur(8px)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            padding: "14px 16px",
            borderBottom: "1px solid rgba(255,255,255,.08)",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <strong style={{ fontSize: 16 }}>{name || "İsimsiz"}</strong>
            <div>
              <button
                onClick={onEdit}
                style={{
                  marginRight: 8,
                  background: "transparent",
                  border: "none",
                  color: "#cbd5e1",
                  cursor: "pointer",
                  fontSize: 16,
                }}
                title="Düzenle"
              >
                ✎
              </button>
              <button
                onClick={onDelete}
                style={{
                  marginRight: 8,
                  background: "transparent",
                  border: "none",
                  color: "#fda4af",
                  cursor: "pointer",
                  fontSize: 16,
                }}
                title="Sil"
              >
                🗑
              </button>
              <button
                onClick={onClose}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#cbd5e1",
                  cursor: "pointer",
                  fontSize: 18,
                }}
                aria-label="Kapat"
                title="Kapat"
              >
                ✕
              </button>
            </div>
          </div>
          <div
            style={{
              fontSize: 12,
              color: "#9ca3af",
              marginTop: 4,
              display: "flex",
              gap: 8,
            }}
          >
            <span>{type}</span>
            {dbType && <span>• Tür: {dbType}</span>}
          </div>
        </div>

        <div
          style={{
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            overflowY: "auto",
            flexGrow: 1,
          }}
        >
          {/* Parent LineString bilgisi */}
          {parentLineId && (
            <div
              style={{
                background: "rgba(139,69,19,.15)",
                border: "1px solid rgba(139,69,19,.35)",
                borderRadius: 12,
                padding: "8px 10px",
                fontSize: 13,
              }}
            >
              <span style={{ color: "#deb887" }}>🔗</span> Bağlı LineString:{" "}
              <b>{parentLineName || `ID: ${parentLineId}`}</b>
            </div>
          )}

          {metrics?.length || computedMetrics.length ? (
            <div
              style={{
                background: "rgba(13,110,253,.15)",
                border: "1px solid rgba(13,110,253,.35)",
                borderRadius: 12,
                padding: "8px 10px",
                fontSize: 13,
              }}
            >
              Uzunluk:{" "}
              <b>
                {prettyNum(metrics?.length || computedMetrics.length)} m
              </b>
            </div>
          ) : null}

          {metrics?.area || computedMetrics.area ? (
            <div
              style={{
                background: "rgba(230,126,34,.15)",
                border: "1px solid rgba(230,126,34,.35)",
                borderRadius: 12,
                padding: "8px 10px",
                fontSize: 13,
              }}
            >
              Alan: <b>{prettyNum(metrics?.area || computedMetrics.area)} m²</b>
            </div>
          ) : null}

          {/* İç geometriler */}
          {containedGeometries && containedGeometries.length > 0 && (
            <div
              style={{
                background: "rgba(34,197,94,.12)",
                border: "1px solid rgba(34,197,94,.25)",
                borderRadius: 12,
                padding: 10,
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  color: "#e6ffed",
                  marginBottom: 8,
                }}
              >
                Bu alanın içindekiler ({containedGeometries.length})
              </div>
              <ul
                style={{
                  padding: 0,
                  margin: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                {containedGeometries.map((c, idx) => (
                  <li
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "rgba(255,255,255,0.03)",
                      padding: "6px 8px",
                      borderRadius: 8,
                      cursor: "pointer",
                    }}
                    onClick={() => onItemClick?.(c.id)}
                  >
                    <span style={{ color: "#e5e7eb" }}>
                      {c.name || "İsimsiz"}
                    </span>
                    <span style={{ fontSize: 12, opacity: 0.8 }}>{c.type}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Resimler */}
          {resolvedImages && resolvedImages.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: 12,
                  color: "#9ca3af",
                  marginBottom: 8,
                }}
              >
                Resimler ({resolvedImages.length})
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  overflowX: "auto",
                  paddingBottom: 4,
                }}
              >
                {resolvedImages.map((src, idx) => (
                  <img
                    key={idx}
                    src={resolveSrc(src)}
                    alt={`img-${idx}`}
                    onClick={() => openImageModal(resolveSrc(src))}
                    style={{
                      width: 80,
                      height: 60,
                      objectFit: "cover",
                      borderRadius: 8,
                      border: "1px solid rgba(255,255,255,0.06)",
                      cursor: "pointer",
                      transition: "transform 0.2s ease",
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.transform = "scale(1.05)";
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.transform = "scale(1)";
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* WKT */}
          <div
            style={{
              background: "rgba(255,255,255,.03)",
              border: "1px dashed rgba(255,255,255,.08)",
              borderRadius: 12,
              padding: "8px 10px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 4,
              }}
            >
              <div style={{ opacity: 0.7, fontSize: 12 }}>WKT</div>
              <button
                onClick={() => setWktExpanded(!wktExpanded)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#cbd5e1",
                  cursor: "pointer",
                  fontSize: 12,
                  padding: "2px 6px",
                  borderRadius: 4,
                }}
              >
                {wktExpanded ? "Küçült" : "Genişlet"}
              </button>
            </div>
            <div
              style={{
                fontSize: 11,
                color: "#cbd5e1",
                wordBreak: "break-all",
                maxHeight: wktExpanded ? "none" : "40px",
                overflow: wktExpanded ? "visible" : "hidden",
                lineHeight: "1.3",
              }}
            >
              {wkt}
            </div>
          </div>
        </div>
      </div>

      {/* Resim Modal */}
      {modalImage && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 3000,
            cursor: "pointer",
          }}
          onClick={closeImageModal}
        >
          <div
            style={{
              position: "relative",
              maxWidth: "90vw",
              maxHeight: "90vh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <img
              src={modalImage}
              alt="Büyütülmüş resim"
              style={{
                maxWidth: "100%",
                maxHeight: "100%",
                objectFit: "contain",
                borderRadius: 8,
                boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
              }}
              onClick={(e) => e.stopPropagation()}
            />
            <button
              onClick={closeImageModal}
              style={{
                position: "absolute",
                top: -40,
                right: -40,
                background: "rgba(255,255,255,0.9)",
                border: "none",
                borderRadius: "50%",
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: 18,
                fontWeight: "bold",
                color: "#333",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
