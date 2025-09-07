import React, { useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import OLMap from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import OSM from "ol/source/OSM";
import { fromLonLat } from "ol/proj";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import { Draw, Modify, Translate, Select, Snap } from "ol/interaction";
import WKT from "ol/format/WKT";
import { Style, Stroke, Fill, Circle as CircleStyle } from "ol/style";
import { never } from "ol/events/condition";
import * as turf from "@turf/turf";

const Map = forwardRef(
  (
    {
      features,
      visibleTypes,
      onFeatureClick,
      onGeometryDrawn,
      onAreaSelected,
      onGeometryUpdate,
      editMode,
    },
    ref
  ) => {
    const mapRef = useRef(null);
    const vectorSourceRef = useRef(new VectorSource());
    const vectorLayerRef = useRef(null);

    const drawRef = useRef(null);
    const modifyRef = useRef(null);
    const translateRef = useRef(null);
    const selectForTranslateRef = useRef(null);
    const selectForClickRef = useRef(null);
    const snapRef = useRef(null);

    // style
    const featureStyle = (feature) => {
      const geom = feature.getGeometry();
      const type = geom.getType();
      const styles = [];

      if (type === "Point") {
        styles.push(
          new Style({
            image: new CircleStyle({
              radius: 6,
              fill: new Fill({ color: "rgba(0,153,255,0.9)" }),
              stroke: new Stroke({ color: "#0057b8", width: 1 }),
            }),
          })
        );
      } else if (type === "LineString") {
        styles.push(
          new Style({
            stroke: new Stroke({ color: "#2b87d4", width: 3 }),
          })
        );
        // node ekle
        geom.getCoordinates().forEach((c) => {
          styles.push(
            new Style({
              geometry: new WKT().readGeometry(
                `POINT(${c[0]} ${c[1]})`,
                { dataProjection: "EPSG:3857", featureProjection: "EPSG:3857" }
              ),
              image: new CircleStyle({
                radius: 4,
                fill: new Fill({ color: "#270468ff" }),
                stroke: new Stroke({ color: "#fff", width: 1 }),
              }),
            })
          );
        });
      } else if (type === "Polygon") {
        styles.push(
          new Style({
            stroke: new Stroke({ color: "#2b87d4", width: 3 }),
            fill: new Fill({ color: "rgba(43,135,212,0.3)" }), // Daha opak - üst üste gelenler birleşik görünsün
          })
        );
        // dış halka koordinatlarına node ekle
        geom.getCoordinates()[0].forEach((c) => {
          styles.push(
            new Style({
              geometry: new WKT().readGeometry(
                `POINT(${c[0]} ${c[1]})`,
                { dataProjection: "EPSG:3857", featureProjection: "EPSG:3857" }
              ),
              image: new CircleStyle({
                radius: 4,
                fill: new Fill({ color: "#00cc44" }),
                stroke: new Stroke({ color: "#fff", width: 1 }),
              }),
            })
          );
        });
      }

      return styles;
    };

    useEffect(() => {
      vectorLayerRef.current = new VectorLayer({
        source: vectorSourceRef.current,
        style: featureStyle,
      });

      mapRef.current = new OLMap({
        target: "map",
        layers: [new TileLayer({ source: new OSM() }), vectorLayerRef.current],
        view: new View({
          center: fromLonLat([35, 39]),
          zoom: 6,
          enableRotation: false,
        }),
      });

      // Snap interaction'ı ekle (her zaman aktif)
      snapRef.current = new Snap({ 
        source: vectorSourceRef.current,
        pixelTolerance: 15,
        edge: true,
        vertex: true
      });
      mapRef.current.addInteraction(snapRef.current);

      // click -> feature info
      selectForClickRef.current = new Select({
        layers: [vectorLayerRef.current],
        hitTolerance: 6,
      });
      mapRef.current.addInteraction(selectForClickRef.current);

      selectForClickRef.current.on("select", (evt) => {
        if (evt.selected && evt.selected.length > 0) {
          const feat = evt.selected[0];
          const props = feat.getProperties().appFeature;
          if (props && props.imagePaths) {
            props.images = props.imagePaths;
          }

          if (props && props.type === "Polygon") {
            try {
              const format = new WKT();
              const polyGeom = format
                .readGeometry(props.wkt, {
                  dataProjection: "EPSG:4326",
                  featureProjection: "EPSG:4326",
                });
              const turfPolygon = turf.polygon(polyGeom.getCoordinates());

              const contained = [];
              features.forEach((f) => {
                if (f.id === props.id) return;
                try {
                  const g = format.readGeometry(f.wkt, {
                    dataProjection: "EPSG:4326",
                    featureProjection: "EPSG:4326",
                  });

                  if (f.type === "Point") {
                    const coords = g.getCoordinates();
                    const pt = turf.point(coords);
                    if (turf.booleanPointInPolygon(pt, turfPolygon)) {
                      contained.push(f);
                    }
                  } else if (f.type === "LineString") {
                    const ls = turf.lineString(g.getCoordinates());
                    if (turf.booleanWithin(ls, turfPolygon)) {
                      contained.push(f);
                    }
                  }
                } catch (err) {
                  console.warn("contain check error", err);
                }
              });

              props.containedGeometries = contained;
            } catch (err) {
              console.warn("polygon check error", err);
            }
          }

          onFeatureClick?.(props);
        }
        selectForClickRef.current.getFeatures().clear();
      });

      // draw handlers
      document.addEventListener("activateDraw", (e) => {
        if (drawRef.current) mapRef.current.removeInteraction(drawRef.current);
        if (!e.detail) return;

        drawRef.current = new Draw({ 
          source: vectorSourceRef.current, 
          type: e.detail,
          snapTolerance: 15
        });
        mapRef.current.addInteraction(drawRef.current);

        drawRef.current.on("drawend", (evt) => {
          const format = new WKT();
          const geom = evt.feature.getGeometry();
          const wkt = format.writeGeometry(geom.clone().transform("EPSG:3857", "EPSG:4326"));
          onGeometryDrawn?.(e.detail, wkt, evt.feature);
        });
      });

      // select area polygon
      document.addEventListener("activateSelectArea", () => {
        if (drawRef.current) mapRef.current.removeInteraction(drawRef.current);
        drawRef.current = new Draw({ 
          source: vectorSourceRef.current, 
          type: "Polygon",
          snapTolerance: 15
        });
        mapRef.current.addInteraction(drawRef.current);

        drawRef.current.on("drawend", (evt) => {
          const format = new WKT();
          const geom = evt.feature.getGeometry();
          const wkt = format.writeGeometry(geom.clone().transform("EPSG:3857", "EPSG:4326"));
          onAreaSelected?.(wkt);
          vectorSourceRef.current.removeFeature(evt.feature);
        });
      });

      return () => mapRef.current.setTarget(null);
    }, [features]);

    // edit mode interactions
    useEffect(() => {
      if (modifyRef.current) mapRef.current.removeInteraction(modifyRef.current);
      if (translateRef.current) mapRef.current.removeInteraction(translateRef.current);
      if (selectForTranslateRef.current) mapRef.current.removeInteraction(selectForTranslateRef.current);

      if (editMode) {
        modifyRef.current = new Modify({
          source: vectorSourceRef.current,
          insertVertexCondition: never,
          pixelTolerance: 15
        });
        mapRef.current.addInteraction(modifyRef.current);

        selectForTranslateRef.current = new Select({
          layers: [vectorLayerRef.current],
          hitTolerance: 6,
        });
        mapRef.current.addInteraction(selectForTranslateRef.current);

        translateRef.current = new Translate({ 
          features: selectForTranslateRef.current.getFeatures(),
          pixelTolerance: 15
        });
        mapRef.current.addInteraction(translateRef.current);

        const format = new WKT();
        const onUpdate = (featuresCollection) => {
          featuresCollection.forEach((f) => {
            try {
              const wkt = format.writeGeometry(f.getGeometry().clone().transform("EPSG:3857", "EPSG:4326"));
              const props = f.getProperties().appFeature;
              if (props) onGeometryUpdate?.({ id: props.id, wkt, name: props.name, type: props.type });
            } catch (e) {
              console.warn("update error", e);
            }
          });
        };

        modifyRef.current.on("modifyend", (evt) => onUpdate(evt.features));
        translateRef.current.on("translateend", (evt) => onUpdate(evt.features));
      }
    }, [editMode]);

    // render features
    useEffect(() => {
      const format = new WKT();
      vectorSourceRef.current.clear();

      if (!features || features.length === 0) {
        try {
          const v = mapRef.current.getView();
          v.setCenter(fromLonLat([35, 39]));
          v.setZoom(6);
          v.setExtent(null);
        } catch {}
        return;
      }

      let combinedExtent = null;

      features.forEach((f) => {
        if (visibleTypes.length > 0 && !visibleTypes.includes(f.type)) return;
        try {
          const feat = format.readFeature(f.wkt, { dataProjection: "EPSG:4326", featureProjection: "EPSG:3857" });
          feat.setProperties({ appFeature: f });
          vectorSourceRef.current.addFeature(feat);

          const ext = feat.getGeometry().getExtent();
          if (!combinedExtent) combinedExtent = ext.slice();
          else {
            combinedExtent[0] = Math.min(combinedExtent[0], ext[0]);
            combinedExtent[1] = Math.min(combinedExtent[1], ext[1]);
            combinedExtent[2] = Math.max(combinedExtent[2], ext[2]);
            combinedExtent[3] = Math.max(combinedExtent[3], ext[3]);
          }
        } catch (e) {
          console.warn("Feature parse error", e);
        }
      });

      try {
        const view = mapRef.current.getView();
        if (combinedExtent) {
          const pad = 20000;
          const padded = [combinedExtent[0] - pad, combinedExtent[1] - pad, combinedExtent[2] + pad, combinedExtent[3] + pad];
          view.setExtent(padded);
        } else {
          view.setExtent(null);
        }
      } catch (e) {
        console.warn("set extent error", e);
      }
    }, [features, visibleTypes]);

    useImperativeHandle(ref, () => ({
      removeFeature: (olFeature) => vectorSourceRef.current.removeFeature(olFeature),
      zoomToFeature: (f) => {
        try {
          const format = new WKT();
          const feat = format.readFeature(f.wkt, { dataProjection: "EPSG:4326", featureProjection: "EPSG:3857" });
          mapRef.current.getView().fit(feat.getGeometry().getExtent(), {
            duration: 600,
            padding: [120, 120, 120, 120],
            maxZoom: 14,
          });
        } catch (e) {
          console.warn("zoomToFeature error", e);
        }
      },
      getViewState: () => {
        const v = mapRef.current.getView();
        return { center: v.getCenter(), zoom: v.getZoom() };
      },
      setViewState: (st) => {
        const v = mapRef.current.getView();
        v.setCenter(st.center);
        v.setZoom(st.zoom);
      },
    }));

    return <div id="map" style={{ width: "100%", height: "100vh" }} />;
  }
);

export default Map;