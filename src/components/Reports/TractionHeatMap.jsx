import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { getStateCoordinates } from "./nigeriaStates";
import { NIGERIA_OUTLINE } from "./nigeriaOutline";

const NIGERIA_BOUNDS = L.latLngBounds(NIGERIA_OUTLINE);
const PAN_LIMIT = NIGERIA_BOUNDS.pad(0.15);
const MASK_COLOR = "#0f1013";
const HEAT_GRADIENT = { 0.15: "#2b83ff", 0.35: "#2fd6c1", 0.55: "#9be34f", 0.75: "#ffd23f", 1: "#ff3b30" };
const WORLD = [[-90, -180], [-90, 180], [90, 180], [90, -180]];
const integer = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

/**
 * Snapchat-style glowing heat map of where activity comes from, limited to Nigeria.
 * `regions` are state totals ({ state, count }); `points` are exact coordinates
 * ({ lat, lng }) and are blended in when present. Shows the map beside a ranked
 * list of states and stacks on small screens.
 */
const TractionHeatMap = ({ regions = [], points = [], unit = "orders" }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  const { heatData, unmapped, total, ranking } = useMemo(() => {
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
    const known = regions.filter((region) => getStateCoordinates(region.state));
    const knownTotal = known.reduce((acc, region) => acc + (Number(region.count) || 0), 0) || 1;
    const ranked = [...known]
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((region) => ({ ...region, share: Math.round((region.count / knownTotal) * 100) }));
    return { heatData: data, unmapped: missing, total: sum, ranking: ranked };
  }, [regions, points]);

  useEffect(() => {
    let cancelled = false;
    const map = L.map(containerRef.current, {
      zoomSnap: 0.25,
      maxBounds: PAN_LIMIT,
      maxBoundsViscosity: 1,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    // Standard OpenStreetMap tiles, darkened with a CSS filter (see the style tag below).
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Border: <a href="https://www.geoboundaries.org">geoBoundaries</a>',
      maxZoom: 18,
      className: "traction-map-tiles",
    }).addTo(map);

    // Hide everything outside Nigeria: a world-sized polygon with Nigeria cut out of it.
    map.createPane("mask").style.zIndex = 350;
    L.polygon([WORLD, NIGERIA_OUTLINE], { pane: "mask", stroke: false, fillColor: MASK_COLOR, fillOpacity: 1, interactive: false }).addTo(map);
    L.polygon(NIGERIA_OUTLINE, { pane: "mask", color: "#ffffff", opacity: 0.35, weight: 1.5, fill: false, interactive: false }).addTo(map);

    // Fit the whole country into whatever size the container is, and stop zooming out past that.
    const fit = () => {
      map.invalidateSize();
      map.setMinZoom(0);
      map.fitBounds(NIGERIA_BOUNDS, { padding: [8, 8], animate: false });
      map.setMinZoom(map.getZoom());
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(containerRef.current);

    mapRef.current = map;
    // leaflet.heat expects a global L, so load it after exposing Leaflet.
    window.L = L;
    import("leaflet.heat").then(() => {
      if (!cancelled) map.fire("heatready");
    });
    return () => {
      cancelled = true;
      observer.disconnect();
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
      // maxZoom is kept below the map's minimum zoom so points are never faded out.
      layerRef.current = L.heatLayer(heatData, { radius: 30, blur: 24, maxZoom: 4, max: 1, minOpacity: 0.4, gradient: HEAT_GRADIENT }).addTo(map);
    };
    draw();
    map.on("heatready", draw);
    return () => map.off("heatready", draw);
  }, [heatData]);

  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(280px,460px)_minmax(0,1fr)]">
      <style>{`.traction-map-tiles{filter:invert(1) hue-rotate(180deg) brightness(.85) contrast(.9) saturate(.5)}`}</style>
      <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-lg lg:mx-0" style={{ background: MASK_COLOR }}>
        <div ref={containerRef} className="w-full" style={{ aspectRatio: "1.15 / 1", background: MASK_COLOR }} />
        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg bg-black/65 px-2.5 py-2 text-[10px] text-white backdrop-blur">
          <div className="mb-1 h-1.5 w-24 rounded-full" style={{ background: "linear-gradient(90deg,#2b83ff,#2fd6c1,#9be34f,#ffd23f,#ff3b30)" }} />
          <div className="flex justify-between text-white/70"><span>Low</span><span>High</span></div>
        </div>
        {!total && (
          <div className="pointer-events-none absolute inset-0 z-[500] grid place-items-center bg-black/40 px-6 text-center text-xs font-medium text-white">No location activity for this period.</div>
        )}
      </div>

      <div className="min-w-0 self-center">
        <h3 className="text-sm font-bold text-[#101828]">Top states</h3>
        <div className="mt-3 space-y-2.5">
          {ranking.map((item, index) => (
            <div key={item.state} className="grid grid-cols-[22px_minmax(80px,1.1fr)_minmax(0,2fr)_auto] items-center gap-3 text-xs">
              <span className="text-[#667085]">{index + 1}</span>
              <span className="truncate font-medium">{item.state}</span>
              <div className="h-3 overflow-hidden rounded-full bg-[#edf0f3]"><div className="h-full rounded-full" style={{ width: `${Math.max(item.share, 3)}%`, background: "linear-gradient(90deg,#2fd6c1,#ffd23f,#ff3b30)" }} /></div>
              <span className="whitespace-nowrap text-right"><strong>{integer.format(item.count)}</strong> <em className="ml-1 not-italic text-[#667085]">{item.share}%</em></span>
            </div>
          ))}
          {!ranking.length && <p className="text-xs text-[#667085]">No states to rank for this period.</p>}
        </div>
        <p className="mt-4 text-[11px] text-[#667085]">
          Ranking counts {unit} with a known state.
          {unmapped > 0 && ` ${integer.format(unmapped)} ${unit} are outside Nigeria or have no known state and are left off the map.`}
        </p>
      </div>
    </div>
  );
};

export default TractionHeatMap;
