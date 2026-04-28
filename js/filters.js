const PALABRAS_ISP_REQUIERE = [
  'desinfectante', 'sanitizante', 'registro sanitario', 'registro isp',
  'amonio cuaternario', 'permetrina', 'tetrametrina', 'hospitalario',
  'uso clínico', 'uso clinico', 'haccp', 'norma brc'
];

const PALABRAS_ISP_NO_REQUIERE = [
  'aseo general', 'limpieza general', 'productos de aseo',
  'detergentes', 'limpieza de oficinas'
];

const PALABRAS_ASEO = [
  'aseo', 'limpieza', 'higiene', 'detergente', 'jabón', 'jabon',
  'papel higiénico', 'papel higienico', 'papel toalla',
  'bolsa basura', 'bolsas de basura', 'bolsas basura',
  'implementos de aseo', 'insumos de aseo', 'productos de aseo',
  'escoba', 'mopa', 'paño de piso', 'trapeador',
  'cloro', 'blanqueador', 'limpiapiso', 'limpiapisos',
  'desengrasante', 'guantes de látex', 'guantes latex'
];

const TIPOS_VALIDOS = ['L1', 'LE', 'CO', 'AG', 'AGI'];

const Filters = {
  esRegionBiobio(unidad) {
    if (!unidad) return false;
    const region = (unidad.Region || unidad.region || '').toLowerCase();
    const codigo = String(unidad.CodigoRegion || unidad.codigoRegion || '');
    return region.includes('biob') || codigo === '8';
  },

  esCategoriaAseo(nombre, descripcion) {
    const texto = `${nombre || ''} ${descripcion || ''}`.toLowerCase();
    return PALABRAS_ASEO.some(p => texto.includes(p));
  },

  esMontoValido(monto) {
    const m = parseFloat(monto) || 0;
    return m >= 200000 && m <= 1500000;
  },

  esTipoValido(tipo) {
    if (!tipo) return true;
    return TIPOS_VALIDOS.includes((tipo || '').toUpperCase());
  },

  detectarISP(nombre, descripcion) {
    const texto = `${nombre || ''} ${descripcion || ''}`.toLowerCase();
    const noRequiere = PALABRAS_ISP_NO_REQUIERE.some(p => texto.includes(p));
    if (noRequiere) return false;
    return PALABRAS_ISP_REQUIERE.some(p => texto.includes(p));
  },

  procesarLicitacion(lic) {
    const nombre = lic.Nombre || '';
    const descripcion = lic.Descripcion || lic.descripcion || '';
    const unidad = lic.UnidadCompradora || {};
    const fechaCierre = lic.FechaCierre || lic.FechaTermino || lic.fechaCierre;

    return {
      ...lic,
      diasHastaCierre: calcularDias(fechaCierre),
      requiereISP: this.detectarISP(nombre, descripcion),
      esAseo: this.esCategoriaAseo(nombre, descripcion),
      esBiobio: this.esRegionBiobio(unidad)
    };
  },

  aplicarFiltrosBase(listado) {
    return listado
      .map(lic => this.procesarLicitacion(lic))
      .filter(lic => {
        if (!lic.esBiobio) return false;
        if (!lic.esAseo) return false;
        if (!this.esMontoValido(lic.MontoEstimado)) return false;
        if (lic.diasHastaCierre < 1) return false;
        return true;
      });
  },

  aplicarFiltrosUI(licitaciones, filtros) {
    return licitaciones.filter(lic => {
      if (filtros.soloRecomendadas && lic.semaforo?.color !== 'verde') return false;

      if (filtros.comuna && filtros.comuna.trim()) {
        const municipio = (lic.UnidadCompradora?.Municipio || '').toLowerCase();
        if (!municipio.includes(filtros.comuna.toLowerCase().trim())) return false;
      }

      const montoMin = parseInt(filtros.montoMin) || 0;
      const montoMax = parseInt(filtros.montoMax) || 9999999;
      if (lic.MontoEstimado < montoMin || lic.MontoEstimado > montoMax) return false;

      return true;
    });
  }
};
