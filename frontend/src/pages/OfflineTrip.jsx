import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/common/SEO';
import { apiRequest } from '../services/api';

export default function OfflineTrip() {
  let cache = null; try { cache = JSON.parse(localStorage.getItem('apex-offline-trip-cache') || 'null'); } catch { cache = null; }
  const [safety, setSafety] = useState(() => { try { return JSON.parse(localStorage.getItem('apex-offline-safety-cache') || '[]'); } catch { return []; } });
  useEffect(() => { apiRequest('/safety/regions').then((data) => { setSafety(data); localStorage.setItem('apex-offline-safety-cache', JSON.stringify(data)); }).catch(() => {}); }, []);
  return <main className="mx-auto min-h-[70vh] max-w-3xl px-4 pb-16 pt-28 sm:px-6 sm:pt-32"><SEO title="Offline trip notes | Apex Himalaya" /><h1 className="text-3xl font-bold">Offline trip notes</h1>{cache ? <><h2 className="mt-6 text-xl font-semibold">Itinerary</h2>{(cache.itinerary || []).map((day) => <p key={day.day} className="mt-2 text-sm">Day {day.day}: {day.title}{day.altitude_m != null ? ` · ${day.altitude_m} m` : ''}</p>)}<h2 className="mt-6 text-xl font-semibold">Preparation checklist</h2>{(cache.preparation || []).map((task) => <p key={task} className="mt-2 text-sm">✓ {task}</p>)}</> : <p className="mt-4 text-slate-600">Sign in online and save trip notes for offline access.</p>}<section className="mt-7"><h2 className="text-xl font-semibold">Emergency information</h2>{safety.map((region) => <article key={region._id || region.region} className="mt-3 rounded-xl border bg-white p-4"><h3 className="font-semibold">{region.region}</h3>{(region.emergency_contacts || []).map((contact) => <p key={`${contact.name}-${contact.phone}`} className="mt-1 text-sm break-words">{contact.name}: {contact.phone}</p>)}{(region.hospitals || []).map((place) => <p key={place.name} className="mt-1 text-sm break-words">{place.name}: {place.phone} {place.address}</p>)}{region.rescue_details && <p className="mt-2 text-sm">{region.rescue_details}</p>}</article>)}</section><Link className="mt-6 inline-block text-emerald-800 underline" to="/safety">Open the safety hub</Link></main>;
}
