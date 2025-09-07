import { useState } from "react";

function Navbar({
  onAddGeometryClick,
  onTogglePanel,
  panelVisible,
  selectedTypes,
  onChangeSelectedTypes,
  onSelectArea,
  onEditModeToggle,
  editMode = false,
}) {
  const [sel, setSel] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelectChange = (e) => {
    const v = e.target.value;
    if (!v) return;
    if (v === "SelectArea") onSelectArea();
    else onAddGeometryClick(v);
    setSel("");
  };

  const toggleType = (t) => {
    const exists = selectedTypes.includes(t);
    if (exists) onChangeSelectedTypes(selectedTypes.filter((x) => x !== t));
    else onChangeSelectedTypes([...selectedTypes, t]);
  };

  const showAllTypes = () => {
    onChangeSelectedTypes(["Point", "LineString", "Polygon"]);
  };

  const pill = (t, label) => (
    <button
      key={t}
      type="button"
      onClick={() => toggleType(t)}
      style={{
        padding: "8px 10px",
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,.18)",
        background: selectedTypes.includes(t) ? "#0ea5e9" : "transparent",
        color: selectedTypes.includes(t) ? "#fff" : "#ecf0f1",
        fontSize: 13,
        cursor: "pointer",
        display: "block",
        width: "100%",
        textAlign: "left",
        marginBottom: 4,
      }}
    >
      {label}
    </button>
  );

  return (
    <>
      {/* Düzenleme modu aktif bildirim banner'ı */}
      {editMode && (
        <div
          style={{
            background: "linear-gradient(90deg, #f59e0b, #d97706)",
            color: "#fff",
            padding: "8px 20px",
            textAlign: "center",
            fontWeight: "600",
            fontSize: "14px",
            boxShadow: "0 2px 8px rgba(245, 158, 11, 0.3)",
            animation: "pulse 2s infinite",
          }}
        >
          🔧 DÜZENLEME MODU AKTİF - Mevcut geometrileri düzenleyebilirsiniz
        </div>
      )}

      <nav
        style={{
          background: "linear-gradient(90deg,#2c3e50,#3b5770)",
          color: "#ecf0f1",
          padding: "12px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: "0 2px 12px rgba(0,0,0,0.25)",
          position: "sticky",
          top: 0,
          zIndex: 2000,
          borderBottom: "1px solid rgba(0,0,0,0.15)",
        }}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ fontWeight: 700, fontSize: 18, marginRight: 8 }}>
            HARİTA
          </div>

          <select
            value={sel}
            onChange={handleSelectChange}
            disabled={editMode}
            style={{
              padding: "10px 12px",
              borderRadius: 12,
              border: "1px solid rgba(0,0,0,.12)",
              background: editMode ? "#555" : "#34495e",
              color: editMode ? "#999" : "#ecf0f1",
              fontSize: 14,
              cursor: editMode ? "not-allowed" : "pointer",
              outline: "none",
            }}
          >
            <option value="">Geometri Ekle</option>
            <option value="Point">Point</option>
            <option value="LineString">Linestring</option>
            <option value="Polygon">Polygon</option>
            <option value="SelectArea">Alan Seç</option>
          </select>

          <button
            onClick={onEditModeToggle}
            style={{
              padding: "10px 12px",
              borderRadius: 12,
              border: "none",
              background: editMode ? "#ef4444" : "#10b981",
              color: "#fff",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 500,
              boxShadow: editMode ? "0 0 10px rgba(239, 68, 68, 0.4)" : "0 0 10px rgba(16, 185, 129, 0.4)",
              transition: "all 0.3s ease",
            }}
            title={
              editMode
                ? "Düzenleme modundan çık"
                : "Düzenleme moduna geç"
            }
          >
            {editMode ? "✕ Düzenleme" : "✎ Düzenle"}
          </button>

          <div style={{ position: "relative", marginLeft: 6 }}>
            <button
              onClick={() => setMenuOpen((s) => !s)}
              style={{
                padding: "10px 12px",
                borderRadius: 12,
                border: "none",
                background: "#1f2937",
                color: "#ecf0f1",
                cursor: "pointer",
              }}
              title="Gösterilecek türleri seç"
            >
              Gösterilecek Türler ▾
            </button>
            {menuOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  left: 0,
                  background: "#2d3748",
                  padding: 8,
                  borderRadius: 8,
                  boxShadow: "0 6px 24px rgba(0,0,0,.3)",
                  zIndex: 2200,
                  minWidth: 160,
                }}
              >
                {pill("Point", "Points")}
                {pill("LineString", "Linestrings")}
                {pill("Polygon", "Polygons")}
                <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                  <button
                    onClick={showAllTypes}
                    style={{
                      padding: "6px 8px",
                      borderRadius: 8,
                      background: "#0ea5e9",
                      border: "none",
                      color: "#fff",
                      cursor: "pointer",
                      fontSize: 12,
                      flex: 1,
                    }}
                  >
                    Hepsini Göster
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button
            type="button"
            onClick={onTogglePanel}
            style={{
              padding: "10px 14px",
              border: "none",
              borderRadius: 12,
              background: panelVisible
                ? "#ef4444"
                : "linear-gradient(90deg,#22c1c3,#1abc9c)",
              color: "#fff",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {panelVisible ? "Paneli Kapat" : "Kayıtlı Konumlar"}
          </button>
        </div>
      </nav>

      
    </>
  );
}
 
export default Navbar;