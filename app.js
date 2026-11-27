/* =========================================================
   Islamabad Air Log - Mini Environmental Monitoring Web GIS
   Map library : MapLibre GL JS
   Weather API : Open-Meteo (no API key needed)
   ========================================================= */

// 1. Three locations
const STATIONS = [
  { name: "Barakahu",              area: "Eastern Islamabad",      lat: 33.7387, lng: 73.1835 },
  { name: "COMSATS University",    area: "Park Road Campus",       lat: 33.6513, lng: 73.1562 },
  { name: "Faisal Mosque",         area: "Sector E-7",             lat: 33.7295, lng: 73.0372 }
];

// 2. API request URL: one call that returns all three locations
//    (this is the URL to put in your report)
const API_URL =
  "https://api.open-meteo.com/v1/forecast" +
  "?latitude=" + STATIONS.map(s => s.lat).join(",") +
  "&longitude=" + STATIONS.map(s => s.lng).join(",") +
  "&current=temperature_2m,relative_humidity_2m,wind_speed_10m" +
  "&timezone=auto";

// 3. Temperature -> marker colour
function colorFor(t) {
  if (t < 5)  return "#3b82f6"; // cold
  if (t < 15) return "#22b8cf"; // cool
  if (t < 25) return "#f5b82e"; // mild
  if (t < 35) return "#f97316"; // warm
  return "#e11d48";             // hot
}

// 4. Map setup (OpenStreetMap standard tiles - free, no API key needed)
const map = new maplibregl.Map({
  container: "map",
  center: [73.06, 33.72],
  zoom: 11.5,
  style: {
    version: 8,
    sources: {
      base: {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© OpenStreetMap contributors"
      }
    },
    layers: [{ id: "base", type: "raster", source: "base" }]
  }
});
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

const stationsEl = document.getElementById("stations");
const updatedEl = document.getElementById("updated");
let markers = [];

// 5. Fetch weather and draw everything
async function loadWeather() {
  stationsEl.innerHTML = '<div class="loading">Reading the sky…</div>';
  markers.forEach(m => m.remove());
  markers = [];

  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error("Open-Meteo answered with status " + res.status);
    const json = await res.json();
    const results = Array.isArray(json) ? json : [json]; // multi-location = array

    stationsEl.innerHTML = "";
    const bounds = new maplibregl.LngLatBounds();

    results.forEach((data, i) => {
      const s = STATIONS[i];
      const cur = data.current;
      const units = data.current_units;
      const temp = cur.temperature_2m;
      const hum = cur.relative_humidity_2m;
      const wind = cur.wind_speed_10m;
      const color = colorFor(temp);

      // Marker element
      const el = document.createElement("div");
      el.className = "pin";
      el.style.setProperty("--c", color);
      el.textContent = Math.round(temp) + "°";

      // Popup: temperature, relative humidity, wind speed
      const popup = new maplibregl.Popup({ offset: 34, closeButton: true }).setHTML(`
        <div style="--c:${color}">
          <div class="pop-head">
            <h3>${s.name}</h3>
            <span>${s.area}</span>
          </div>
          <div class="pop-body" style="--c:${color}">
            <div class="row">
              <div class="top">Temperature <b>${temp}${units.temperature_2m}</b></div>
              <div class="bar"><i style="width:${Math.min(Math.max((temp + 10) / 55 * 100, 4), 100)}%"></i></div>
            </div>
            <div class="row">
              <div class="top">Relative humidity <b>${hum}${units.relative_humidity_2m}</b></div>
              <div class="bar"><i style="width:${hum}%"></i></div>
            </div>
            <div class="row">
              <div class="top">Wind speed <b>${wind} ${units.wind_speed_10m}</b></div>
              <div class="bar"><i style="width:${Math.min(wind / 60 * 100, 100)}%"></i></div>
            </div>
          </div>
        </div>`);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([s.lng, s.lat])
        .setPopup(popup)
        .addTo(map);
      markers.push(marker);
      bounds.extend([s.lng, s.lat]);

      // Station card in the side rail
      const card = document.createElement("button");
      card.className = "station";
      card.type = "button";
      card.style.setProperty("--c", color);
      card.innerHTML = `
        <h2>${s.name}</h2>
        <span class="big">${Math.round(temp)}<small>°C</small></span>
        <span class="meta">${hum}% humidity · ${wind} ${units.wind_speed_10m}</span>`;
      card.addEventListener("click", () => {
        map.flyTo({ center: [s.lng, s.lat], zoom: 14, duration: 1400 });
        if (!popup.isOpen()) marker.togglePopup();
      });
      stationsEl.appendChild(card);
    });

    map.fitBounds(bounds, { padding: { top: 90, bottom: 90, left: 420, right: 90 }, maxZoom: 13, duration: 1200 });

    const now = new Date();
    updatedEl.textContent = "Updated " + now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch (err) {
    console.error(err);
    stationsEl.innerHTML =
      '<div class="error">Could not load weather data. Check your internet connection and press Refresh. (' +
      err.message + ")</div>";
  }
}

document.getElementById("refresh").addEventListener("click", loadWeather);
map.on("load", loadWeather);