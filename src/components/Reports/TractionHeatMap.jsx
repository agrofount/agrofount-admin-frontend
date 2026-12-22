import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { getStateCoordinates } from "./nigeriaStates";

const NIGERIA_CENTER = [9.08, 8.68];
// Nigeria with a small margin. The map cannot be panned or zoomed out beyond this.
const NIGERIA_BOUNDS = L.latLngBounds([3.9, 2.4], [14.2, 15.0]);
const HEAT_GRADIENT = { 0.15: "#2b83ff", 0.35: "#2fd6c1", 0.55: "#9be34f", 0.75: "#ffd23f", 1: "#ff3b30" };

/**
 * Snapchat-style glowing heat map of where activity comes from.
 * `regions` are state totals ({ state, count }); `points` are exact
 * coordinates ({ lat, lng }) and are blended in when present.
 */
const TractionHeatMap = ({ regions = [], points = [], unit = "orders", height = 360 }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  const { heatData, unmapped, total, top } = useMemo(() => {
    const max = Math.max(1, ...regions.map((region) => Number(region.count) || 0));
    const data = [];
    let missing = 0;
    regions.forEach((region) => {
      const coords = getStateCoordinates(region.state);
      if (!coords) {
        missing += Number(region.count) || 0;
        return;
      }
      data.push([coords[0], coords[1], Math.max(0.2, (Number(region.count) || 0) / max)]);
    });
    points.forEach((point) => {
      // Ignore exact coordinates that fall outside Nigeria.
      if (NIGERIA_BOUNDS.contains([point.lat, point.lng])) data.push([point.lat, point.lng, 0.35]);
      else missing += 1;
    });
    const sum = regions.reduce((acc, region) => acc + (Number(region.count) || 0), 0) + points.length;
    const leader = [...regions].sort((a, b) => b.count - a.count)[0];
    return { heatData: data, unmapped: missing, total: sum, top: leader };
  }, [regions, points]);

  useEffect(() => {
    let cancelled = false;
    const map = L.map(containerRef.current, { center: NIGERIA_CENTER, zoom: 6, minZoom: 6, maxBounds: NIGERIA_BOUNDS, maxBoundsViscosity: 1, scrollWheelZoom: false, attributionControl: true });
    // Standard OpenStreetMap tiles, darkened with a CSS filter (see className) so the heat glows.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
      className: "traction-map-tiles",
    }).addTo(map);
    mapRef.current = map;
    // leaflet.heat expects a global L, so load it after exposing Leaflet.
    window.L = L;
    import("leaflet.heat").then(() => {
      if (!cancelled) map.fire("heatready");
    });
    return () => {
      cancelled = true;
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const draw = () => {
      if (!L.heatLayer) return;
      if (layerRef.current) map.removeLayer(layerRef.current);
      layerRef.current = L.heatLayer(heatData, { radius: 42, blur: 32, maxZoom: 9, max: 1, minOpacity: 0.35, gradient: HEAT_GRADIENT }).addTo(map);
      if (heatData.length) {
        map.fitBounds(L.latLngBounds(heatData.map(([lat, lng]) => [lat, lng])), { padding: [60, 60], maxZoom: 7 });
      } else {
        map.setView(NIGERIA_CENTER, 6);
      }
    };
    draw();
    map.on("heatready", draw);
    return () => map.off("heatready", draw);
  }, [heatData]);

  return (
    <div className="relative overflow-hidden rounded-lg">
      <style>{`.traction-map-tiles{filter:invert(1) hue-rotate(180deg) brightness(.85) contrast(.9) saturate(.5)}`}</style>
      <div ref={containerRef} style={{ height }} className="w-full bg-[#1b1d21]" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg bg-black/65 px-3 py-2 text-[11px] text-white backdrop-blur">
        <div className="mb-1 h-1.5 w-28 rounded-full" style={{ background: "linear-gradient(90deg,#2b83ff,#2fd6c1,#9be34f,#ffd23f,#ff3b30)" }} />
        <div className="flex justify-between text-[10px] text-white/70"><span>Low</span><span>High</span></div>
        {top && <p className="mt-1.5 font-semibold">Hottest: {top.state} ({top.count.toLocaleString()} {unit})</p>}
      </div>
      {!total && (
        <div className="pointer-events-none absolute inset-0 z-[500] grid place-items-center bg-black/40 text-xs font-medium text-white">No location activity for this period.</div>
      )}
      {unmapped > 0 && (
        <p className="absolute right-3 top-3 z-[500] rounded-md bg-black/65 px-2 py-1 text-[10px] text-white/80">{unmapped.toLocaleString()} {unit} outside Nigeria or without a known state</p>
      )}
    </div>
  );
};

export default TractionHeatMap;
