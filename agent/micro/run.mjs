// Micro updates — Blueprint §6.14. Slots: 0500 (weather + horoscope), 1230 / 1830 (bullion + mandi when sources are configured).
// Free sources only: Open-Meteo forecast + air quality (no key), NVIDIA NIM for horoscope copy.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, loadEnv } from '../lib/env.mjs';
import { loadConfig } from '../lib/config.mjs';
import { istNow, istDate } from '../lib/state.mjs';
import { chatJson } from '../lib/ai.mjs';

loadEnv();
const REF_CITIES = [
  { state: 'Delhi', district: 'New Delhi', lat: 28.6139, lon: 77.209 },
  { state: 'Maharashtra', district: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { state: 'West Bengal', district: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  { state: 'Tamil Nadu', district: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { state: 'Karnataka', district: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { state: 'Telangana', district: 'Hyderabad', lat: 17.385, lon: 78.4867 },
  { state: 'Gujarat', district: 'Ahmedabad', lat: 23.0225, lon: 72.5714 },
  { state: 'Maharashtra', district: 'Pune', lat: 18.5204, lon: 73.8567 },
];
const WMO = { 0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent rain showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail' };
function aqiBand(v) { if (v == null) return null; if (v <= 50) return 'Good'; if (v <= 100) return 'Moderate'; if (v <= 150) return 'Unhealthy for sensitive groups'; if (v <= 200) return 'Unhealthy'; if (v <= 300) return 'Very unhealthy'; return 'Hazardous'; }
function writeData(rel, obj) { const p = join(REPO_ROOT, 'data', rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8'); }

async function weather() {
  const rows = [];
  for (const c of REF_CITIES) {
    const q = `latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&forecast_days=3&timezone=Asia%2FKolkata`;
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error('open-meteo HTTP ' + r.status);
    const j = await r.json();
    const aq = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c.lat}&longitude=${c.lon}&current=us_aqi`, { signal: AbortSignal.timeout(20000) }).then((x) => x.ok ? x.json() : null).catch(() => null);
    const cur = j.current || {};
    const aqi = aq?.current?.us_aqi ?? null;
    rows.push({
      state: c.state, district: c.district, lat: c.lat, lon: c.lon,
      temp_c: cur.temperature_2m ?? null, feels_like_c: cur.apparent_temperature ?? null, humidity_pct: cur.relative_humidity_2m ?? null,
      wind_kmph: cur.wind_speed_10m ?? null, condition_code: String(cur.weather_code ?? ''), condition_text: WMO[cur.weather_code] || 'Not classified',
      rain_probability_pct: j.hourly?.precipitation_probability?.[0] ?? 0, aqi_us: aqi, aqi_band: aqiBand(aqi),
      forecast_3day: (j.daily?.time || []).slice(0, 3).map((d, i) => ({ date: d, min_c: j.daily.temperature_2m_min[i], max_c: j.daily.temperature_2m_max[i], rain_mm: j.daily.precipitation_sum[i], condition: WMO[j.daily.weather_code[i]] || 'Not classified' })),
      imd_alert: { level: 'not_fetched', text: 'Official IMD alert not integrated yet; check mausam.imd.gov.in for warnings.', valid_till: '' },
    });
  }
  const payload = { updated_at: istNow(), source: 'Open-Meteo forecast + air quality (open-meteo.com); IMD alerts pending', stale: false, data: rows };
  writeData('micro/weather/latest.json', payload); writeData(`micro/weather/${istDate()}.json`, payload);
  return { rows: rows.length };
}

async function horoscope() {
  const promptsDir = join(REPO_ROOT, 'agent', 'prompts');
  const shared = readFileSync(join(promptsDir, 'shared-preamble.md'), 'utf8');
  const hp = readFileSync(join(promptsDir, 'prompt-d-horoscope.md'), 'utf8');
  const signs = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'].map((s) => ({ sign_en: s }));
  const route = loadConfig('models').routing.micro;
  const res = await chatJson({ models: [route.model, ...(route.fallbacks || [])], system: shared + '\n\n' + hp, user: JSON.stringify({ date: istDate(), signs }), temperature: 0, max_tokens: 3000 });
  const rows = Array.isArray(res.json) ? res.json : Array.isArray(res.json?.data) ? res.json.data : Array.isArray(res.json?.signs) ? res.json.signs : null;
  if (!rows || rows.length !== 12) throw new Error('horoscope response was not 12 entries');
  const disclaimer = 'Horoscopes are for entertainment and reflection only and are not a substitute for professional advice.';
  const payload = { updated_at: istNow(), source: 'SaralHelp (NIM ' + res.model + ')', stale: false, disclaimer, data: rows.map((r) => ({ ...r, disclaimer })) };
  writeData('micro/horoscope/latest.json', payload); writeData(`micro/horoscope/${istDate()}.json`, payload);
  return { rows: rows.length, model: res.model };
}

export async function runSlot(slot = '0500') {
  const out = { ok: true, slot, sections: {} };
  if (slot === '0500') {
    try { out.sections.weather = await weather(); } catch (e) { out.ok = false; out.sections.weather = { error: String(e.message || e).slice(0, 160) }; }
    try { out.sections.horoscope = await horoscope(); } catch (e) { out.ok = false; out.sections.horoscope = { error: String(e.message || e).slice(0, 160) }; }
    out.sections.panchang = { skipped: 'local astronomical computation + vetted festival table not configured yet' };
  } else {
    out.sections = { bullion: { skipped: 'IBJA/approved bullion source not configured yet' }, mandi: { skipped: 'Agmarknet/data.gov.in key/source not configured yet' } };
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = await runSlot(process.argv[2] || '0500');
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
}
