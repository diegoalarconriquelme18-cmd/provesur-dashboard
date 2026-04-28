const API_CONFIG = {
  base: 'https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json',
  ticket: 'DA06CB59-ED9C-4C79-8522-C3FCB5EF4F0E',
  proxies: [
    url => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    url => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`
  ]
};

const API = {
  formatearFecha(date) {
    const d = date || new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}${mm}${yyyy}`;
  },

  construirURL(params) {
    const qs = new URLSearchParams({
      ticket: API_CONFIG.ticket,
      ...params
    });
    return `${API_CONFIG.base}?${qs.toString()}`;
  },

  async fetchJSON(url) {
    // Try direct first
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (resp.ok) {
        return await resp.json();
      }
    } catch (e) {
      console.log('Fetch directo falló, usando proxy CORS...', e.message);
    }

    // Try proxies in order
    for (const makeProxy of API_CONFIG.proxies) {
      try {
        const proxyUrl = makeProxy(url);
        const resp = await fetch(proxyUrl, { signal: AbortSignal.timeout(12000) });
        if (resp.ok) {
          const text = await resp.text();
          return JSON.parse(text);
        }
      } catch (e) {
        console.log('Proxy falló, intentando siguiente...', e.message);
      }
    }

    throw new Error(
      'No se pudo conectar a la API de Mercado Público. ' +
      'Verificar conexión a internet o que el ticket sea válido.'
    );
  },

  extraerListado(data) {
    // Handle different response formats
    if (Array.isArray(data)) return data;
    return data.Listado || data.listado || data.licitaciones || [];
  },

  async obtenerLicitacionesDia(fecha) {
    const fechaStr = this.formatearFecha(fecha);
    const url = this.construirURL({ fecha: fechaStr, estado: 'publicada' });
    const data = await this.fetchJSON(url);
    return this.extraerListado(data);
  },

  async obtenerUltimosDias(dias = 1) {
    const todas = [];
    const today = new Date();
    const errores = [];

    for (let i = 0; i < dias; i++) {
      const fecha = new Date(today);
      fecha.setDate(today.getDate() - i);
      try {
        const listado = await this.obtenerLicitacionesDia(fecha);
        todas.push(...listado);
      } catch (e) {
        errores.push({ dia: i, error: e.message });
        if (i === 0) throw e; // Si falla el día de hoy, propagar error
      }
    }

    // Deduplicar por CodigoExterno
    const seen = new Set();
    return todas.filter(lic => {
      const id = lic.CodigoExterno || lic.codigoExterno;
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  },

  async obtenerDetalle(codigoExterno) {
    const url = this.construirURL({ codigo: codigoExterno });
    const data = await this.fetchJSON(url);
    const listado = this.extraerListado(data);
    return listado[0] || null;
  }
};
