// ─────────────────────────────────────────────────────────────────────────
  // APIs usadas (100% gratuitas, sin key, sin registro):
  //   Geocoding: https://geocoding-api.open-meteo.com  → convierte nombre → lat/lon/país
  //   Clima:     https://api.open-meteo.com            → datos reales del clima
  // ─────────────────────────────────────────────────────────────────────────

  const WMO = {
    0:'Despejado',1:'Mayormente despejado',2:'Parcialmente nublado',3:'Nublado',
    45:'Niebla',48:'Niebla con escarcha',
    51:'Llovizna ligera',53:'Llovizna moderada',55:'Llovizna densa',
    61:'Lluvia ligera',63:'Lluvia moderada',65:'Lluvia fuerte',
    71:'Nieve ligera',73:'Nieve moderada',75:'Nevada intensa',
    77:'Granizo',80:'Chubascos ligeros',81:'Chubascos moderados',82:'Chubascos fuertes',
    85:'Chubascos de nieve',86:'Chubascos de nieve fuertes',
    95:'Tormenta',96:'Tormenta con granizo',99:'Tormenta con granizo fuerte'
  };

  let ciudades     = [];
  let unit         = 'C';
  let activeRegion = 'Todas';
  let seleccionado = null;   // ciudad elegida del autocomplete
  let timerBusq   = null;

  // ── GEOCODING: nombre → {lat, lon, nombre, país, admin} ──────────────────
  async function geocodificar(nombre) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nombre)}&count=5&language=es&format=json`;
    const res  = await fetch(url);
    const data = await res.json();   // JSON
    if (!data.results || !data.results.length) throw new Error(`No se encontró "${nombre}"`);
    return data.results;  // array de candidatos
  }

  // ── CLIMA: lat/lon → datos meteorológicos actuales ────────────────────────
  async function fetchClima(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,` +
      `wind_speed_10m,weather_code,uv_index&timezone=auto`;
    const res  = await fetch(url);
    const data = await res.json();   // JSON
    const cur  = data.current;
    return {
      tempC:    Math.round(cur.temperature_2m),
      feels:    Math.round(cur.apparent_temperature),
      humidity: cur.relative_humidity_2m,
      wind:     Math.round(cur.wind_speed_10m),
      wmo:      cur.weather_code,
      uv:       cur.uv_index ?? '—',
    };
  }

  // ── Agregar ciudad combinando ambas APIs ──────────────────────────────────
  async function agregarCiudad(geo) {
    const btn = document.getElementById('agregar');
    btn.textContent = '...';
    btn.disabled    = true;
    ocultarError();

    try {
      const clima = await fetchClima(geo.latitude, geo.longitude);  // Fetch API + Async/Await
      const ciudad = {
        name:    geo.name,
        country: geo.country ?? 'Desconocido',
        region:  geo.admin1 ?? '',
        lat:     geo.latitude,
        lon:     geo.longitude,
        ...clima,
        desc:    WMO[clima.wmo] ?? 'Sin datos',
      };

      const yaExiste = ciudades.some(c => c.lat === ciudad.lat && c.lon === ciudad.lon);
      if (yaExiste) { mostrarError('Esa ciudad ya está en la lista.'); return; }

      ciudades.push(ciudad);
      document.getElementById('search').value = '';
      seleccionado = null;
      renderTodo();
    } catch(e) {
      mostrarError('⚠ Error al obtener el clima. Intenta de nuevo.');
    } finally {
      btn.textContent = '+ Agregar';
      btn.disabled    = false;
    }
  }

  async function agregarDesdeInput() {
    if (seleccionado) { await agregarCiudad(seleccionado); return; }
    const nombre = document.getElementById('search').value.trim();
    if (!nombre) return;
    try {
      const resultados = await geocodificar(nombre);
      await agregarCiudad(resultados[0]);
    } catch(e) { mostrarError(`⚠ ${e.message}`); }
  }

  // ── Autocomplete ──────────────────────────────────────────────────────────
  document.getElementById('search').addEventListener('input', () => {
    clearTimeout(timerBusq);
    const q = document.getElementById('search').value.trim();
    if (q.length < 2) { cerrarSugerencias(); return; }
    timerBusq = setTimeout(() => buscarSugerencias(q), 350);
  });

  document.getElementById('search').addEventListener('keydown', e => {
    if (e.key === 'Enter') { cerrarSugerencias(); agregarDesdeInput(); }
    if (e.key === 'Escape') cerrarSugerencias();
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('#buscador')) cerrarSugerencias();
  });

  async function buscarSugerencias(q) {
    try {
      const resultados = await geocodificar(q);   // Fetch API
      const ul = document.getElementById('sugerencias');
      ul.innerHTML = resultados.map((r, i) => `
        <li onclick="elegirSugerencia(${i})" data-idx="${i}">
          ${r.name}<span>${r.admin1 ? r.admin1 + ', ' : ''}${r.country ?? ''}</span>
        </li>`).join('');
      ul.dataset.resultados = JSON.stringify(resultados);
      ul.style.display = 'block';
    } catch { cerrarSugerencias(); }
  }

  function elegirSugerencia(idx) {
    const resultados = JSON.parse(document.getElementById('sugerencias').dataset.resultados || '[]');
    seleccionado = resultados[idx];
    document.getElementById('search').value = seleccionado.name;
    cerrarSugerencias();
    agregarCiudad(seleccionado);
  }

  function cerrarSugerencias() {
    document.getElementById('sugerencias').style.display = 'none';
  }

  // ── Eliminar ciudad ───────────────────────────────────────────────────────
  function eliminarCiudad(lat, lon) {
    ciudades = ciudades.filter(c => !(c.lat === lat && c.lon === lon));
    renderTodo();
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  function classify(c) {
    if (c >= 35) return 'hot';
    if (c >= 25) return 'warm';
    if (c >= 15) return 'mild';
    if (c >= 5)  return 'cold';
    return 'freezing';
  }
  function toDisplay(c) { return unit === 'C' ? c : Math.round(c * 9/5 + 32); }
  function unitStr()    { return unit === 'C' ? '°C' : '°F'; }

  function setUnit(u) {
    unit = u;
    document.getElementById('btn-c').classList.toggle('active', u === 'C');
    document.getElementById('btn-f').classList.toggle('active', u === 'F');
    renderTodo();
  }
  function mostrarError(msg) {
    const p = document.getElementById('error');
    p.textContent = msg; p.style.display = 'block';
  }
  function ocultarError() { document.getElementById('error').style.display = 'none'; }

  // ── filter() ──────────────────────────────────────────────────────────────
  function filtradas() {
    return ciudades.filter(c => activeRegion === 'Todas' || c.country === activeRegion);
  }

  // ── sort() ────────────────────────────────────────────────────────────────
  function ordenadas(arr) {
    const s = document.getElementById('sort-sel').value;
    return [...arr].sort((a, b) => {
      if (s === 'name')      return a.name.localeCompare(b.name);
      if (s === 'temp-asc')  return a.tempC - b.tempC;
      if (s === 'temp-desc') return b.tempC - a.tempC;
    });
  }

  function setRegion(r) { activeRegion = r; renderTodo(); }

  // ── Filtros por país ──────────────────────────────────────────────────────
  function renderFiltros() {
    const paises = ['Todas', ...[...new Set(ciudades.map(c => c.country))].sort()];
    document.getElementById('filtros').innerHTML = paises.map(p =>
      `<button class="${p === activeRegion ? 'active' : ''}" onclick="setRegion('${p}')">${p}</button>`
    ).join('');
  }

  // ── map() + reduce() — estadísticas ───────────────────────────────────────
  function renderEstadisticas(arr) {
    const sec = document.getElementById('estadisticas');
    if (!arr.length) { sec.innerHTML = ''; return; }

    const temps = arr.map(c => c.tempC);                            // map()
    const avg   = temps.reduce((a, b) => a + b, 0) / temps.length; // reduce() promedio
    const max   = temps.reduce((a, b) => Math.max(a, b));
    const min   = temps.reduce((a, b) => Math.min(a, b));

    const hotCity  = arr.find(c => c.tempC === max);
    const coldCity = arr.find(c => c.tempC === min);

    sec.innerHTML = `
      <article class="stat">
        <strong>${toDisplay(Math.round(avg))}${unitStr()}</strong>
        <span>Promedio global</span>
      </article>
      <article class="stat">
        <strong style="color:#ffb74d">${toDisplay(max)}${unitStr()}</strong>
        <span>Más cálido · ${hotCity.name}</span>
      </article>
      <article class="stat">
        <strong style="color:#4fc3f7">${toDisplay(min)}${unitStr()}</strong>
        <span>Más frío · ${coldCity.name}</span>
      </article>`;
  }

  // ── map() — tarjetas ──────────────────────────────────────────────────────
  function renderCiudades(arr) {
    const lista   = document.getElementById('ciudades');
    const mensaje = document.getElementById('mensaje');

    if (!ciudades.length) {
      lista.innerHTML = '';
      mensaje.style.display = 'block';
      return;
    }
    mensaje.style.display = 'none';
    if (!arr.length) {
      lista.innerHTML = '<p style="color:var(--muted);font-size:14px;padding:1rem">Sin resultados para ese filtro.</p>';
      return;
    }

    const maxT = Math.max(...arr.map(c => c.tempC));
    const minT = Math.min(...arr.map(c => c.tempC));

    // map() genera cada <li>
    lista.innerHTML = arr.map(c => {
      const cl  = classify(c.tempC);
      const pct = maxT === minT ? 50 : Math.round(((c.tempC - minT) / (maxT - minT)) * 100);
      return `
        <li class="ciudad ${cl}">
          <button class="eliminar" onclick="eliminarCiudad(${c.lat},${c.lon})" title="Eliminar">✕</button>
          <p class="nombre">${c.name}</p>
          <p class="pais">${c.country}${c.region ? ' · ' + c.region : ''}</p>
          <p class="temp ${cl}">${toDisplay(c.tempC)}${unitStr()}</p>
          <p class="desc">${c.desc}</p>
          <ul class="meta">
            <li>💧 ${c.humidity}%</li>
            <li>💨 ${c.wind} km/h</li>
            <li>🌡 Sensación ${toDisplay(c.feels)}${unitStr()}</li>
            <li>☀ UV ${c.uv}</li>
          </ul>
          <meter min="0" max="100" value="${pct}"></meter>
        </li>`;
    }).join('');
  }

  function renderTodo() {
    const arr = ordenadas(filtradas());
    renderFiltros();
    renderEstadisticas(arr);
    renderCiudades(arr);
  }

  // ── Ciudades iniciales con Promise.all + map() ────────────────────────────
  async function init() {
    const iniciales = [
      { name:'Bogotá',    latitude:4.711,   longitude:-74.0721, country:'Colombia',      admin1:'Bogotá' },
      { name:'Madrid',    latitude:40.4165,  longitude:-3.7026,  country:'España',        admin1:'Madrid' },
      { name:'Tokyo',     latitude:35.6895,  longitude:139.6917, country:'Japón',         admin1:'Tokyo' },
      { name:'New York',  latitude:40.7128,  longitude:-74.006,  country:'Estados Unidos',admin1:'New York' },
      { name:'Sydney',    latitude:-33.8688, longitude:151.2093, country:'Australia',     admin1:'New South Wales' },
      { name:'El Cairo',  latitude:30.0626,  longitude:31.2497,  country:'Egipto',        admin1:'El Cairo' },
    ];

    // Promise.all + map() — todas las ciudades en paralelo
    const resultados = await Promise.all(
      iniciales.map(async geo => {
        try {
          const clima = await fetchClima(geo.latitude, geo.longitude);
          return { ...geo, ...clima, desc: WMO[clima.wmo] ?? 'Sin datos', lat: geo.latitude, lon: geo.longitude };
        } catch { return null; }
      })
    );

    ciudades = resultados.filter(c => c !== null);  // filter() elimina nulls
    renderTodo();
  }

  init();