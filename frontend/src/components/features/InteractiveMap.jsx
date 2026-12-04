import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Mountain, ArrowRight, Compass, Layers, RotateCcw, MapPin } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { treks as fallbackTreks } from '../../data/treks';
import { useTreks } from '../../hooks/useTreks';
import { useCurrency } from '../currency';

const NEPAL_CENTER = [28.3949, 84.1240];
const NEPAL_DEFAULT_ZOOM = 7;

const MAP_LAYERS = {
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
  },
  terrain: {
    label: 'Terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap',
  },
  street: {
    label: 'Trail Map',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
};

const TREK_COORDINATES = [
  { id: 'everest-base-camp', name: 'Everest Base Camp', lat: 28.0026, lng: 86.8528, region: 'Khumbu / Everest' },
  { id: 'annapurna-circuit', name: 'Annapurna Circuit', lat: 28.7936, lng: 83.9389, region: 'Annapurna' },
  { id: 'langtang-valley', name: 'Langtang Valley', lat: 28.2136, lng: 85.5653, region: 'Langtang' },
  { id: 'gokyo-lakes-trek', name: 'Gokyo Lakes', lat: 27.9536, lng: 86.6934, region: 'Khumbu / Everest' },
  { id: 'manaslu-circuit', name: 'Manaslu Circuit', lat: 28.6003, lng: 84.6967, region: 'Manaslu' },
  { id: 'poon-hill-trek', name: 'Poon Hill', lat: 28.4004, lng: 83.6889, region: 'Annapurna' },
  { id: 'mardi-himal-trek', name: 'Mardi Himal', lat: 28.4582, lng: 83.9301, region: 'Annapurna' },
  { id: 'upper-mustang-trek', name: 'Upper Mustang', lat: 29.1833, lng: 83.9570, region: 'Mustang' },
  { id: 'kanchenjunga-base-camp', name: 'Kanchenjunga', lat: 27.7025, lng: 88.0462, region: 'Eastern Nepal' },
];

function createPinIcon(isActive) {
  return L.divIcon({
    className: 'apex-map-pin',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;transform:translate(-50%,-50%);">
        <span style="position:absolute;inset:0;border-radius:9999px;background:${isActive ? 'rgba(217,154,61,0.35)' : 'rgba(16,185,129,0.28)'};"></span>
        <span style="width:14px;height:14px;border-radius:9999px;background:${isActive ? '#D99A3D' : '#10b981'};border:2.5px solid #ffffff;box-shadow:0 2px 10px rgba(0,0,0,0.5);"></span>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function MapViewportController({ activePin, flyTick, resetTick }) {
  const map = useMap();
  const prefersReducedMotion = useReducedMotion();
  const lastFlyTick = useRef(0);

  useEffect(() => {
    if (flyTick > 0 && flyTick !== lastFlyTick.current && activePin) {
      lastFlyTick.current = flyTick;
      map.flyTo([activePin.lat, activePin.lng], 10, {
        animate: !prefersReducedMotion,
        duration: 0.9,
      });
    }
  }, [activePin, flyTick, map, prefersReducedMotion]);

  useEffect(() => {
    if (resetTick > 0) {
      map.flyTo(NEPAL_CENTER, NEPAL_DEFAULT_ZOOM, {
        animate: !prefersReducedMotion,
        duration: 0.8,
      });
    }
  }, [resetTick, map, prefersReducedMotion]);

  return null;
}

export default function InteractiveMap() {
  const { treks: loadedTreks } = useTreks();
  const { formatNpr } = useCurrency();
  const availableTreks = loadedTreks.length ? loadedTreks : fallbackTreks;

  const [activePinId, setActivePinId] = useState('everest-base-camp');
  const [layerKey, setLayerKey] = useState('satellite');
  const [flyTick, setFlyTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);

  const selectPin = (id) => {
    setActivePinId(id);
    setFlyTick((prev) => prev + 1);
  };

  const pins = useMemo(
    () =>
      TREK_COORDINATES.map((coord) => {
        const trek = availableTreks.find((item) => item.id === coord.id);
        return trek ? { ...coord, trek } : null;
      }).filter(Boolean),
    [availableTreks]
  );

  const activePin = pins.find((pin) => pin.id === activePinId) || pins[0] || null;
  const activeLayer = MAP_LAYERS[layerKey] || MAP_LAYERS.satellite;

  const handleResetView = () => {
    setResetTick((prev) => prev + 1);
  };

  return (
    <section className="py-16 sm:py-24 bg-slate-900 text-white overflow-hidden relative border-t border-white/5">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-emerald-950/20 via-slate-950 to-slate-950 z-0" />

      <div className="container mx-auto px-4 max-w-6xl relative z-10">
        <div className="text-center mb-10 sm:mb-14">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-4 border border-emerald-500/20">
            <Compass size={12} /> Geographical Guide
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold mb-4 text-white">
            Interactive Nepal Trekking Map
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto font-light">
            Explore real Himalayan terrain across Nepal. Select any trail pin or region below to zoom in and inspect route details.
          </p>
        </div>

        {/* Map + Inspector Panel */}
        <div className="bg-slate-950/70 border border-white/10 rounded-3xl p-3 sm:p-5 shadow-2xl">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3 sm:mb-4">
            <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/10 p-1 rounded-xl">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold text-slate-400">
                <Layers size={13} /> Map View
              </span>
              {Object.entries(MAP_LAYERS).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLayerKey(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    layerKey === key
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {cfg.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-slate-900/80 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} /> Reset Nepal View
            </button>
          </div>

          {/* Grid: Real Leaflet Map + Selected Trail Card */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-stretch">
            <div className="relative rounded-2xl overflow-hidden border border-white/10 h-[340px] sm:h-[430px] lg:h-[470px] bg-slate-900 z-0">
              <MapContainer
                center={NEPAL_CENTER}
                zoom={NEPAL_DEFAULT_ZOOM}
                minZoom={6}
                maxZoom={14}
                scrollWheelZoom={false}
                className="h-full w-full"
                aria-label="Interactive Nepal trekking map"
              >
                <TileLayer key={layerKey} url={activeLayer.url} attribution={activeLayer.attribution} />
                <MapViewportController activePin={activePin} flyTick={flyTick} resetTick={resetTick} />

                {pins.map((pin) => {
                  const isActive = activePin?.id === pin.id;
                  return (
                    <Marker
                      key={pin.id}
                      position={[pin.lat, pin.lng]}
                      icon={createPinIcon(isActive)}
                      eventHandlers={{
                        click: () => selectPin(pin.id),
                      }}
                    >
                      <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
                        <span className="font-semibold text-slate-900">{pin.name}</span>
                      </Tooltip>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>

            {/* Selected Trek Detail Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-900/90 p-5">
              <AnimatePresence mode="wait">
                {activePin && (
                  <motion.div
                    key={activePin.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col h-full justify-between"
                  >
                    <div>
                      <div className="relative h-40 rounded-xl overflow-hidden mb-4 border border-white/10">
                        <img
                          src={activePin.trek.image}
                          alt={activePin.trek.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                        <span className="absolute top-3 left-3 text-[10px] bg-slate-950/80 backdrop-blur text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded-md uppercase tracking-wider font-semibold">
                          {activePin.region}
                        </span>
                        <span className="absolute bottom-2.5 left-3 flex items-center gap-1 text-[11px] font-mono text-slate-200">
                          <MapPin size={12} className="text-amber-400" />
                          {activePin.lat.toFixed(2)}° N, {activePin.lng.toFixed(2)}° E
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-white leading-snug">
                        {activePin.trek.name}
                      </h3>
                      <p className="mt-2 text-slate-300 text-xs sm:text-sm font-light leading-relaxed line-clamp-3">
                        {activePin.trek.description}
                      </p>

                      <div className="grid grid-cols-2 gap-3 text-xs border-y border-white/10 py-3 my-4">
                        <div className="flex items-center gap-1.5 text-slate-200">
                          <Calendar size={14} className="text-emerald-400 shrink-0" />
                          <span>{activePin.trek.duration} Days</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-200">
                          <Mountain size={14} className="text-emerald-400 shrink-0" />
                          <span>{activePin.trek.maxAltitude || 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div>
                        <span className="block text-[10px] text-slate-400 uppercase tracking-widest font-bold">
                          Starting From
                        </span>
                        <span className="text-emerald-400 font-extrabold text-base">
                          {formatNpr(activePin.trek.price)}
                        </span>
                      </div>
                      <Link
                        to={`/packages/${activePin.trek.id}`}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition-colors shadow-lg"
                      >
                        View Details <ArrowRight size={14} />
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Quick-Select Trail Pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            {pins.map((pin) => {
              const isActive = activePin?.id === pin.id;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => selectPin(pin.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-amber-400 border-amber-400 text-slate-950 shadow'
                      : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-emerald-500/40 hover:text-white'
                  }`}
                >
                  {pin.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
