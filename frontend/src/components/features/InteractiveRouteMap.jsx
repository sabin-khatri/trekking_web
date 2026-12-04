import { useEffect, useMemo, useRef, useState } from 'react';
import { GeoJSON, MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useReducedMotion } from 'motion/react';

function RoutePlayback({ positions, active }) {
  const map = useMap(); const [index, setIndex] = useState(0); const playbackIndex = useRef(0);
  useEffect(() => { if (!active || positions.length < 2) return undefined; playbackIndex.current = 0; const timer = window.setInterval(() => { playbackIndex.current = (playbackIndex.current + 1) % positions.length; setIndex(playbackIndex.current); map.panTo(positions[playbackIndex.current], { animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 0.25 }); }, 700); return () => window.clearInterval(timer); }, [active, map, positions]);
  return active && positions.length ? <Marker position={positions[index]} title="Route playback position" /> : null;
}

function FitRoute({ geoJson, points }) {
  const map = useMap();
  const bounds = useMemo(() => {
    const coords = points.map((point) => [Number(point.latitude), Number(point.longitude)]).filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    if (!coords.length && geoJson) {
      const collect = (value, output = []) => { if (Array.isArray(value) && value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') output.push([value[1], value[0]]); else if (Array.isArray(value)) value.forEach((child) => collect(child, output)); return output; };
      coords.push(...collect(geoJson));
    }
    return coords.length ? L.latLngBounds(coords) : null;
  }, [geoJson, points]);
  if (bounds?.isValid()) map.fitBounds(bounds, { padding: [24, 24] });
  return null;
}

function SyncSelectedWaypoint({ points }) {
  const map = useMap();
  useEffect(() => {
    const handleWaypoint = (event) => {
      const index = points.findIndex((point, position) => Number(point.day || position + 1) === Number(event.detail?.day));
      if (index >= 0) map.panTo([Number(points[index].latitude), Number(points[index].longitude)], { animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 0.35 });
    };
    window.addEventListener('apex-waypoint-selected', handleWaypoint);
    return () => window.removeEventListener('apex-waypoint-selected', handleWaypoint);
  }, [map, points]);
  return null;
}

export default function InteractiveRouteMap({ trek }) {
  const [playing, setPlaying] = useState(false); const reduceMotion = useReducedMotion();
  const points = trek.waypoints || [];
  const route = points.map((point) => [Number(point.latitude), Number(point.longitude)]).filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
  if (!trek.route_geojson && route.length < 2) return null;
  const center = route[0] || [28.2, 85.5];
  return <section aria-label="Trek route map" className="overflow-hidden rounded-2xl border border-slate-200">
    <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-4"><h2 className="text-xl font-bold text-slate-900">Route map</h2>{route.length > 1 && <button type="button" disabled={reduceMotion} onClick={() => setPlaying((value) => !value)} aria-pressed={playing} className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-60">{reduceMotion ? 'Route animation reduced' : playing ? 'Pause route' : 'Play route'}</button>}</div>
    <MapContainer center={center} zoom={8} scrollWheelZoom={false} className="h-[260px] sm:h-[360px] w-full" aria-label={`${trek.name} route map`}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {trek.route_geojson && <GeoJSON data={trek.route_geojson} />}
      {route.length > 1 && <Polyline positions={route} pathOptions={{ color: '#047857', weight: 4 }} />}
      {points.map((point, index) => Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude)) && <Marker key={`${point.name || 'point'}-${index}`} position={[Number(point.latitude), Number(point.longitude)]} title={point.name || `Waypoint ${index + 1}`} eventHandlers={{ click: () => window.dispatchEvent(new CustomEvent('apex-waypoint-selected', { detail: { day: Number(point.day || index + 1) } })) }} />)}
      <RoutePlayback positions={route} active={playing && !reduceMotion} />
      <SyncSelectedWaypoint points={points} />
      <FitRoute geoJson={trek.route_geojson} points={points} />
    </MapContainer>
  </section>;
}
