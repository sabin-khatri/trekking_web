import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Cloud, Sun, CloudRain, Wind } from 'lucide-react';

const STATIC_LOCATIONS = [
  { name: 'Pokhara', temp: 18, condition: 'Partly Cloudy', icon: null, iconCode: null, color: 'text-teal-400' },
  { name: 'Namche Bazar', temp: 2, condition: 'Clear', icon: null, iconCode: null, color: 'text-yellow-400' },
  { name: 'Lukla', temp: 5, condition: 'Cloudy', icon: null, iconCode: null, color: 'text-slate-400' },
  { name: 'Kathmandu', temp: 22, condition: 'Sunny', icon: null, iconCode: null, color: 'text-orange-400' },
];

const QUERIES = [
  { q: 'Pokhara', label: 'Pokhara' },
  { q: 'Namche', label: 'Namche Bazar' },
  { q: 'Lukla', label: 'Lukla' },
  { q: 'Kathmandu', label: 'Kathmandu' },
];

function FallbackIcon({ condition }) {
  const c = (condition || '').toLowerCase();
  if (c.includes('rain') || c.includes('drizzle') || c.includes('snow'))
    return <CloudRain className="w-6 h-6 text-blue-400" />;
  if (c.includes('cloud')) return <Cloud className="w-6 h-6 text-slate-400" />;
  if (c.includes('wind')) return <Wind className="w-6 h-6 text-teal-400" />;
  return <Sun className="w-6 h-6 text-yellow-400" />;
}

export default function WeatherWidget() {
  const [locations, setLocations] = useState(STATIC_LOCATIONS);
  const [isLive, setIsLive] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const apiKey = import.meta.env.VITE_WEATHER_API_KEY;
    if (!apiKey) return; // fall back to static

    let cancelled = false;
    Promise.all(
      QUERIES.map(({ q, label }) =>
        fetch(
          `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(q)}&appid=${apiKey}&units=metric`
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!data) return null;
            return {
              name: label,
              temp: Math.round(data.main.temp),
              condition: data.weather[0]?.description
                ? data.weather[0].description.charAt(0).toUpperCase() + data.weather[0].description.slice(1)
                : 'Clear',
              iconCode: data.weather[0]?.icon || null,
              color: 'text-sky-300',
            };
          })
          .catch(() => null)
      )
    ).then((results) => {
      if (cancelled) return;
      const live = results.filter(Boolean);
      if (live.length > 0) {
        setLocations(live);
        setIsLive(true);
      }
    });

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % locations.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [locations.length]);

  const current = locations[currentIndex];

  return (
    <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 shadow-xl w-64 absolute top-24 right-8 z-20 hidden lg:block">
      <div className="flex items-center justify-between mb-3">
        <div className="text-white/80 text-xs font-bold uppercase tracking-wider">Live Conditions</div>
        {isLive && (
          <span className="flex items-center gap-1 text-green-400 text-[10px] font-semibold uppercase tracking-widest">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
            Live
          </span>
        )}
      </div>

      <div className="relative h-16">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 flex items-center justify-between"
          >
            <div>
              <h4 className="text-white font-bold text-sm">{current.name}</h4>
              <div className="text-white/80 text-xs">{current.condition}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-white">{current.temp}°C</span>
              {current.iconCode ? (
                <img
                  src={`https://openweathermap.org/img/wn/${current.iconCode}@2x.png`}
                  alt={current.condition}
                  className="w-10 h-10 object-contain"
                />
              ) : (
                <FallbackIcon condition={current.condition} />
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
