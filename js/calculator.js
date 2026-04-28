const Calculator = {
  calcularRentabilidad(montoEstimado) {
    const monto = parseFloat(montoEstimado) || 0;
    const costoEstimado = Math.round(monto * 0.65);
    const margenPotencial = Math.round(monto - costoEstimado);
    const capitalNecesario = costoEstimado;
    const margenPct = monto > 0 ? Math.round((margenPotencial / monto) * 100) : 0;
    return { costoEstimado, margenPotencial, capitalNecesario, margenPct };
  },

  evaluarSemaforo(licitacion, capitalDisponible) {
    const { requiereISP, diasHastaCierre } = licitacion;
    const monto = parseFloat(licitacion.MontoEstimado) || 0;
    const { margenPotencial, capitalNecesario } = this.calcularRentabilidad(monto);

    if (requiereISP) {
      return {
        color: 'rojo',
        emoji: '🔴',
        texto: 'PASAR',
        razon: 'Requiere ISP — ProveSur no puede ofertar'
      };
    }
    if (capitalNecesario > capitalDisponible) {
      return {
        color: 'rojo',
        emoji: '🔴',
        texto: 'PASAR',
        razon: `Capital insuficiente (necesita ${formatCLP(capitalNecesario)})`
      };
    }
    if (diasHastaCierre < 2) {
      return {
        color: 'amarillo',
        emoji: '🟡',
        texto: 'EVALUAR',
        razon: 'Plazo ajustado — menos de 2 días'
      };
    }
    if (monto > 1000000) {
      return {
        color: 'amarillo',
        emoji: '🟡',
        texto: 'EVALUAR',
        razon: 'Monto alto — revisar disponibilidad de capital'
      };
    }
    if (margenPotencial < 100000) {
      return {
        color: 'amarillo',
        emoji: '🟡',
        texto: 'EVALUAR',
        razon: 'Margen bajo — menos de $100.000'
      };
    }
    return {
      color: 'verde',
      emoji: '🟢',
      texto: 'POSTULAR',
      razon: 'Cumple todos los criterios'
    };
  }
};

function formatCLP(monto) {
  if (monto == null) return 'N/A';
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
  }).format(monto);
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('es-CL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function calcularDias(fechaCierre) {
  if (!fechaCierre) return -1;
  try {
    const cierre = new Date(fechaCierre);
    const hoy = new Date();
    const diff = cierre - hoy;
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  } catch {
    return -1;
  }
}
