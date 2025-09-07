import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import Map from "./components/Map";
import Popup from "./components/Popup";
import InfoPopup from "./components/InfoPopup";
import ErrorBoundary from "./components/ErrorBoundary";
import WKT from "ol/format/WKT";
import * as turf from "@turf/turf";
import toast from "react-hot-toast";
import { getAllPoints, getPagedPoints, addPoint, updatePoint, deletePoint, API_HOST } from "./api/pointsApi";
import { debounce } from "lodash";

function App() {
  const [features, setFeatures] = useState([]);
  const [popupData, setPopupData] = useState(null);
  const [infoPopup, setInfoPopup] = useState(null);
  const [panelVisible, setPanelVisible] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [selectedTypes, setSelectedTypes] = useState(["Point", "LineString", "Polygon"]);
  const [selectionWkt, setSelectionWkt] = useState(null);
  const [prevView, setPrevView] = useState(null);
  const [editMode, setEditMode] = useState(false);
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize] = useState(20);
  const [pagedData, setPagedData] = useState([]);
  const [loading, setLoading] = useState(false);

  const mapRef = useRef(null);

  // Lodash debounce ile arama işlemi
  const debouncedSetSearch = useCallback(
    debounce((searchValue) => {
      setDebouncedSearch(searchValue);
    }, 300),
    []
  );

  // Arama değeri değiştiğinde debounce'u tetikle
  useEffect(() => {
    debouncedSetSearch(search);
    
    // Cleanup function
    return () => {
      debouncedSetSearch.cancel();
    };
  }, [search, debouncedSetSearch]);

  const normalizeType = (t) => {
    if (!t || typeof t !== "string") return t;
    const u = t.toUpperCase();
    if (u.includes("POINT")) return "Point";
    if (u.includes("LINE")) return "LineString";
    if (u.includes("POLY")) return "Polygon";
    return t;
  };

  const normalizeDbItem = (d) => {
    const format = new WKT();
    let t = d.type;
    if (!t && d.wkt) {
      try {
        const f = format.readFeature(d.wkt, {
          dataProjection: "EPSG:4326",
          featureProjection: "EPSG:3857",
        });
        t = f.getGeometry().getType();
      } catch {}
    }
    if (typeof t === "string") t = normalizeType(t);

    let raw = d.imagePaths ?? d.ImagePaths ?? d.images ?? d.Images ?? [];
    let parsed = [];
    if (raw) {
      if (Array.isArray(raw)) parsed = raw;
      else if (typeof raw === "string") {
        try {
          const p = JSON.parse(raw);
          if (Array.isArray(p)) parsed = p;
          else if (typeof p === "string") parsed = [p];
          else parsed = [];
        } catch {
          if (raw.includes(",")) parsed = raw.split(",").map((s) => s.trim()).filter(Boolean);
          else parsed = raw ? [raw] : [];
        }
      }
    }

    const images = (parsed || [])
      .map((p) => {
        if (!p) return null;
        if (p.startsWith("http://") || p.startsWith("https://")) return p;
        const path = p.startsWith("/") ? p : `/${p}`;
        return `${API_HOST}${path}`;
      })
      .filter(Boolean);

    return {
      id: d.id ?? d.Id,
      name: d.name ?? d.Name ?? "",
      wkt: d.wkt ?? d.WKT ?? "",
      fromDb: true,
      type: t || "Unknown",
      images,
      imagePaths: parsed,
      dbType: d.type || d.Type,
      parentLineId: d.parentLineId || d.ParentLineId || null,
    };
  };

  // Harita için tüm verileri yükle
  const loadAllDataForMap = async () => {
    try {
      const data = await getAllPoints();
      const normalized = (data || []).map(normalizeDbItem);
      setFeatures((prev) => [...prev.filter((x) => !x.fromDb), ...normalized]);
    } catch (e) {
      console.error("Harita verileri yüklenirken hata:", e);
    }
  };

  // Panel için sayfalı verileri yükle
  const loadPagedData = async (page = 1) => {
    if (!panelVisible) return;
    
    setLoading(true);
    try {
      const result = await getPagedPoints(page, pageSize);
      const normalized = (result.data || []).map(normalizeDbItem);
      
      setPagedData(normalized);
      setCurrentPage(result.page);
      setTotalPages(result.totalPages);
      setTotalCount(result.totalCount);
    } catch (e) {
      console.error("Sayfalı veriler yüklenirken hata:", e);
      setPagedData([]);
    } finally {
      setLoading(false);
    }
  };

  // İlk yükleme - sadece harita için tüm veriler
  useEffect(() => {
    loadAllDataForMap();
  }, []);

  // Panel açıldığında sayfalı verileri yükle
  useEffect(() => {
    if (panelVisible) {
      loadPagedData(1);
    }
  }, [panelVisible]);

  // Sayfa değiştiğinde yeni verileri yükle
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages && newPage !== currentPage) {
      loadPagedData(newPage);
    }
  };

  const dispatchDraw = (detail) =>
    document.dispatchEvent(new CustomEvent("activateDraw", { detail }));

  const handleAddGeometryClick = (geomType) => {
    if (!geomType) return;
    setInfoPopup(null);
    dispatchDraw(geomType);
  };

  const handleSelectArea = () => {
    setInfoPopup(null);
    setSelectionWkt(null);
    document.dispatchEvent(new CustomEvent("activateSelectArea", { detail: "SelectArea" }));
  };

  const handleGeometryDrawn = (geomType, wkt, feature) => {
    const id = Date.now();
    const newFeature = {
      id,
      type: geomType,
      wkt,
      name: "",
      olFeature: feature,
      fromDb: false,
    };
    setFeatures((prev) => [...prev, newFeature]);
    setPopupData({ ...newFeature, geomType });
  };

  const handleSave = async (saveData) => {
    const {
      name,
      wkt,
      images,
      editing = false,
      keepExistingImages = true,
      type,
      parentLineId,
    } = saveData;

    try {
      if (editing && popupData?.id) {
        await updatePoint({
          id: popupData.id,
          name,
          wkt,
          images,
          keepExistingImages,
          type,
          parentLineId,
        });
        
        // Verileri yeniden yükle
        await loadAllDataForMap();
        if (panelVisible) {
          await loadPagedData(currentPage);
        }
        
        setPopupData(null);
        setEditMode(false);
        return;
      }

      // Yeni ekleme - tip validasyonu frontend'de yapıldı, backend'e gönder
      await addPoint({
        name,
        wkt,
        images,
        type,
        parentLineId,
      });

      // Verileri yeniden yükle
      await loadAllDataForMap();
      if (panelVisible) {
        await loadPagedData(currentPage);
      }

      // Haritadan geçici feature'ı kaldır
      if (popupData?.olFeature && mapRef.current) {
        mapRef.current.removeFeature(popupData.olFeature);
      }
      
      setFeatures((prev) => prev.filter((f) => f.id !== popupData?.id));
      setPopupData(null);
    } catch (e) {
      console.error("handleSave error:", e);
      // Hata durumunda geçici feature'ı haritadan kaldır
      if (popupData?.olFeature && mapRef.current) {
        mapRef.current.removeFeature(popupData.olFeature);
      }
      setFeatures((prev) => prev.filter((f) => f.id !== popupData?.id));
      setPopupData(null);
    }
  };

  const handleCancel = () => {
    if (popupData?.olFeature && mapRef.current) {
      mapRef.current.removeFeature(popupData.olFeature);
    }
    if (popupData) {
      setFeatures((prev) => prev.filter((f) => f.id !== popupData.id));
    }
    setPopupData(null);
    setEditMode(false);
  };

  const handleFeatureClick = (f) => {
    const current = mapRef.current?.getViewState?.();
    if (current && !prevView) setPrevView(current);

    setInfoPopup(f);
    mapRef.current?.zoomToFeature(f);
  };

  const closeInfo = () => {
    setInfoPopup(null);
    if (prevView && mapRef.current?.setViewState) mapRef.current.setViewState(prevView);
    setPrevView(null);
  };

  const handleAreaSelected = (areaWkt) => {
    setSelectionWkt(areaWkt);
    setPanelVisible(true);
  };

  const handleDelete = async (f) => {
    if (!f?.id) return;
    if (!window.confirm("Bu konumu silmek istediğinize emin misiniz?")) return;

    try {
      await deletePoint(f.id);
      
      // Verileri yeniden yükle
      await loadAllDataForMap();
      if (panelVisible) {
        await loadPagedData(currentPage);
      }
      
      setInfoPopup(null);
    } catch (e) {
      console.error("delete error:", e);
    }
  };

  const handleEdit = (f) => {
    setPopupData({
      id: f.id,
      geomType: f.type,
      wkt: f.wkt,
      name: f.name,
      editing: true,
      existingImages: f.images || f.imagePaths || [],
      type: f.dbType,
      parentLineId: f.parentLineId,
    });
    setEditMode(true);
  };

  const handleGeometryUpdate = ({ id, wkt, name, type }) => {
    const existingFeature = features.find((f) => f.id === id);
    setPopupData({
      id,
      geomType: type,
      wkt,
      name,
      editing: true,
      existingImages: existingFeature ? existingFeature.images || existingFeature.imagePaths || [] : [],
      type: existingFeature?.dbType,
      parentLineId: existingFeature?.parentLineId,
    });
  };

  const handleInfoItemClick = (id) => {
    const f = features.find((x) => x.id === id);
    if (f) mapRef.current?.zoomToFeature(f);
  };

  // Panel için liste verilerini hazırla - useMemo ile optimize edilmiş
  const listItems = useMemo(() => {
    const format = new WKT();
    let selectionPolygon = null;
    if (selectionWkt) {
      try {
        const feature = format.readFeature(selectionWkt, {
          dataProjection: "EPSG:4326",
          featureProjection: "EPSG:3857",
        });
        const coords = feature.getGeometry().clone().transform("EPSG:3857", "EPSG:4326").getCoordinates();
        selectionPolygon = turf.polygon(coords);
      } catch (e) {
        console.error("Alan parse error:", e);
      }
    }

    let filtered = pagedData
      .filter((f) => (filterType === "ALL" ? true : f.type === filterType))
      .filter((f) => (selectedTypes.length === 0 ? true : selectedTypes.includes(f.type)))
      .filter((f) => (f.name || "").toLowerCase().includes(debouncedSearch.toLowerCase()));

    if (selectionPolygon) {
      filtered = filtered.filter((f) => {
        try {
          if (!f.wkt) return false;
          const feat = format.readFeature(f.wkt, {
            dataProjection: "EPSG:4326",
            featureProjection: "EPSG:3857",
          });
          const geom = feat.getGeometry();
          if (!geom) return false;

          const coords = geom.clone().transform("EPSG:3857", "EPSG:4326").getCoordinates();

          if (f.type === "Point") {
            const point = turf.point(coords);
            return turf.booleanPointInPolygon(point, selectionPolygon);
          }
          return false;
        } catch {
          return false;
        }
      });
    }

    return filtered;
  }, [pagedData, filterType, selectedTypes, debouncedSearch, selectionWkt]);

  return (
    <ErrorBoundary>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { background: "#363636", color: "#fff" },
          success: { duration: 3000 },
          error: { duration: 5000 },
        }}
      />

      <Navbar
        onAddGeometryClick={handleAddGeometryClick}
        onTogglePanel={() => setPanelVisible((p) => !p)}
        panelVisible={panelVisible}
        selectedTypes={selectedTypes}
        onChangeSelectedTypes={setSelectedTypes}
        onSelectArea={handleSelectArea}
        onEditModeToggle={() => setEditMode((v) => !v)}
        editMode={editMode}
      />

      <Map
        ref={mapRef}
        features={features}
        visibleTypes={selectedTypes}
        onFeatureClick={handleFeatureClick}
        onGeometryDrawn={handleGeometryDrawn}
        onAreaSelected={handleAreaSelected}
        onGeometryUpdate={handleGeometryUpdate}
        editMode={editMode}
      />

      {panelVisible && (
        <div
          style={{
            position: "absolute",
            right: 16,
            top: 76,
            zIndex: 2300,
            width: 360,
            height: "70vh",
            background: "rgba(255,255,255,0.96)",
            borderRadius: 12,
            boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            padding: 12,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {selectionWkt && (
            <div style={{ fontSize: 12, color: "#0369a1", marginBottom: 6, fontWeight: 500 }}>
              Seçilen alan içindeki konumlar listeleniyor
            </div>
          )}

          {/* Arama ve filtreler */}
          <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ara (isim)"
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                outline: "none",
              }}
            />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #d1d5db",
                background: "#fff",
              }}
            >
              <option value="ALL">Hepsi</option>
              <option value="Point">Point</option>
              <option value="LineString">LineString</option>
              <option value="Polygon">Polygon</option>
            </select>
          </div>

          {/* Pagination bilgisi */}
          <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>Toplam: {totalCount} konum</span>
            <span>Sayfa {currentPage} / {totalPages}</span>
          </div>

          {/* Loading göstergesi */}
          {loading && (
            <div style={{ textAlign: "center", padding: "20px", color: "#6b7280" }}>
              Yükleniyor...
            </div>
          )}

          {/* Liste */}
          <div style={{ flex: 1, overflowY: "auto", marginBottom: 8 }}>
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {!loading && listItems.length === 0 && (
                <li style={{ color: "#6b7280", textAlign: "center", padding: "20px" }}>
                  Kayıtlı konum bulunamadı.
                </li>
              )}
              {!loading && listItems.map((f) => (
                <li
                  key={f.id}
                  onClick={() => {
                    mapRef.current?.zoomToFeature(f);
                    setPanelVisible(false);
                  }}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "#fff",
                    border: "1px solid #e6e6e6",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{f.name || "İsimsiz"}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>
                      {f.type} {f.dbType && `(${f.dbType} tipi)`}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>{f.id}</div>
                </li>
              ))}
            </ul>
          </div>

          {/* Pagination kontrolleri */}
          {totalPages > 1 && !loading && (
            <div style={{ 
              display: "flex", 
              justifyContent: "center", 
              alignItems: "center", 
              gap: 8, 
              paddingTop: 8, 
              borderTop: "1px solid #e5e7eb" 
            }}>
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                style={{
                  padding: "6px 10px",
                  border: "1px solid #d1d5db",
                  borderRadius: 6,
                  background: currentPage === 1 ? "#f9fafb" : "#fff",
                  color: currentPage === 1 ? "#9ca3af" : "#374151",
                  cursor: currentPage === 1 ? "not-allowed" : "pointer",
                  fontSize: 12,
                }}
              >
                ◀ Önceki
              </button>
              
              <div style={{ display: "flex", gap: 4 }}>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      style={{
                        padding: "6px 8px",
                        border: "1px solid #d1d5db",
                        borderRadius: 4,
                        background: currentPage === pageNum ? "#0ea5e9" : "#fff",
                        color: currentPage === pageNum ? "#fff" : "#374151",
                        cursor: "pointer",
                        fontSize: 12,
                        minWidth: 28,
                      }}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>
              
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                style={{
                  padding: "6px 10px",
                  border: "1px solid #d1d5db",
                  borderRadius: 6,
                  background: currentPage === totalPages ? "#f9fafb" : "#fff",
                  color: currentPage === totalPages ? "#9ca3af" : "#374151",
                  cursor: currentPage === totalPages ? "not-allowed" : "pointer",
                  fontSize: 12,
                }}
              >
                Sonraki ▶
              </button>
            </div>
          )}
        </div>
      )}

      {popupData && <Popup popupData={popupData} onSave={handleSave} onCancel={handleCancel} />}

      {infoPopup && (
        <InfoPopup
          data={{
            ...infoPopup,
            dbType: infoPopup.dbType,
            parentLineId: infoPopup.parentLineId,
          }}
          onClose={closeInfo}
          onEdit={() => handleEdit(infoPopup)}
          onDelete={() => handleDelete(infoPopup)}
          onItemClick={handleInfoItemClick}
        />
      )}
    </ErrorBoundary>
  );
}

export default App;