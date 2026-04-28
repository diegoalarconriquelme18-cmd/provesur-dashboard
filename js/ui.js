const APP = {
  state: null,
  licitacionesBase: [],
  licitacionesFiltradas: [],
  filtrosUI: {
    soloRecomendadas: false,
    comuna: '',
    montoMin: 200000,
    montoMax: 1500000,
    diasBusqueda: 1
  },

  async init() {
    this.state = Storage.getState();
    this.actualizarHeader();
    this.setupEventListeners();
    await this.cargarLicitaciones();
  },

  actualizarHeader() {
    const { capital } = this.state;
    const disponible = Math.max(0, capital.total - capital.committed);
    const activas = Object.values(this.state.postulated).filter(p => !p.cobrado).length;

    document.getElementById('capital-total').textContent = formatCLP(capital.total);
    document.getElementById('capital-committed').textContent = formatCLP(capital.committed);
    document.getElementById('capital-disponible').textContent = formatCLP(disponible);
    document.getElementById('capital-pending').textContent = formatCLP(capital.pendingCollection);
    document.getElementById('licitaciones-activas').textContent = activas;
  },

  async cargarLicitaciones() {
    const btnRefresh = document.getElementById('btn-refresh');
    const loading = document.getElementById('loading');
    const errorBox = document.getElementById('error-box');
    const grid = document.getElementById('licitaciones-grid');

    btnRefresh.disabled = true;
    loading.classList.remove('hidden');
    errorBox.classList.add('hidden');
    grid.innerHTML = '';

    try {
      const dias = parseInt(this.filtrosUI.diasBusqueda) || 1;
      const listado = await API.obtenerUltimosDias(dias);

      document.getElementById('count-api').textContent = listado.length;

      // Apply base filters
      const filtradas = Filters.aplicarFiltrosBase(listado)
        .filter(lic => {
          const id = lic.CodigoExterno;
          return !this.state.discarded.includes(id);
        });

      // Calculate rentabilidad + semaforo
      const capitalDisponible = Math.max(
        0,
        this.state.capital.total - this.state.capital.committed
      );

      filtradas.forEach(lic => {
        lic.rentabilidad = Calculator.calcularRentabilidad(lic.MontoEstimado);
        lic.semaforo = Calculator.evaluarSemaforo(lic, capitalDisponible);
        lic.yaPostule = !!this.state.postulated[lic.CodigoExterno];
      });

      // Sort: verde → amarillo → rojo
      const orden = { verde: 0, amarillo: 1, rojo: 2 };
      filtradas.sort((a, b) => (orden[a.semaforo.color] || 0) - (orden[b.semaforo.color] || 0));

      this.licitacionesBase = filtradas;
      this.aplicarFiltrosUI();

    } catch (e) {
      console.error(e);
      errorBox.classList.remove('hidden');
      document.getElementById('error-text').textContent = e.message;
    } finally {
      loading.classList.add('hidden');
      btnRefresh.disabled = false;
    }
  },

  aplicarFiltrosUI() {
    const filtradas = Filters.aplicarFiltrosUI(this.licitacionesBase, this.filtrosUI);
    this.licitacionesFiltradas = filtradas;
    document.getElementById('count-filtradas').textContent = filtradas.length;
    this.renderCards(filtradas);
  },

  renderCards(lista) {
    const grid = document.getElementById('licitaciones-grid');

    if (lista.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <p class="empty-title">Sin licitaciones disponibles</p>
          <p class="empty-desc">No se encontraron licitaciones que cumplan los criterios de ProveSur.<br>
          Prueba ampliar el rango de días o ajustar los filtros.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = lista.map(lic => this.renderCard(lic)).join('');
  },

  renderCard(lic) {
    const id = lic.CodigoExterno || '';
    const nombre = lic.Nombre || 'Sin título';
    const unidad = lic.UnidadCompradora || {};
    const monto = lic.MontoEstimado || 0;
    const tipo = lic.Tipo || lic.tipo || '—';
    const fechaPubl = formatDate(lic.FechaPublicacion || lic.fechaPublicacion);
    const fechaCierre = formatDate(lic.FechaCierre || lic.FechaTermino || lic.fechaCierre);
    const { rentabilidad, semaforo, diasHastaCierre, requiereISP, yaPostule } = lic;

    const urlMP = `https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=${id}`;

    const diasLabel = diasHastaCierre === 1 ? '1 día' :
                      diasHastaCierre > 0 ? `${diasHastaCierre} días` : 'Vence hoy';

    const ispHTML = requiereISP
      ? `<span class="isp-badge isp-requiere">⚠️ Posible ISP — verificar bases</span>`
      : `<span class="isp-badge isp-ok">✅ Sin requerimiento ISP</span>`;

    const postulateLabel = yaPostule ? '✓ Postulado' : 'Ya postulé';
    const postulateClass = yaPostule ? 'btn-postulado-active' : 'btn-postulado';

    return `
      <div class="card card-${semaforo.color}" data-id="${id}">

        <div class="card-top">
          <span class="semaforo-pill semaforo-${semaforo.color}">
            ${semaforo.emoji} ${semaforo.texto}
          </span>
          <span class="tipo-pill">${tipo}</span>
        </div>

        <div class="card-content">
          <p class="card-organismo">${unidad.Nombre || 'Organismo desconocido'}</p>
          <p class="card-id">ID: <span>${id}</span></p>
          <p class="card-titulo">${nombre}</p>
          <div class="card-isp">${ispHTML}</div>
        </div>

        <div class="card-metrics">
          <div class="metric-item">
            <span class="metric-lbl">Monto ref.</span>
            <span class="metric-val">${formatCLP(monto)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Margen est.</span>
            <span class="metric-val metric-green">${formatCLP(rentabilidad.margenPotencial)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Capital nec.</span>
            <span class="metric-val">${formatCLP(rentabilidad.capitalNecesario)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Cierra en</span>
            <span class="metric-val ${diasHastaCierre <= 2 ? 'metric-red' : ''}">${diasLabel}</span>
          </div>
        </div>

        <div class="card-dates">
          ${unidad.Municipio ? `<span>📍 ${unidad.Municipio}</span>` : ''}
          <span>Pub: ${fechaPubl}</span>
          <span>Cierre: ${fechaCierre}</span>
        </div>

        <div class="card-razon semaforo-razon-${semaforo.color}">
          ${semaforo.razon}
        </div>

        <div class="card-actions">
          <a href="${urlMP}" target="_blank" rel="noopener noreferrer" class="btn btn-mp">
            Ver en MP ↗
          </a>
          <button class="btn ${postulateClass}"
                  onclick="APP.togglePostulado('${id}', \`${nombre.replace(/`/g, "'")}\`, ${monto})">
            ${postulateLabel}
          </button>
          <button class="btn btn-descartar"
                  onclick="APP.descartar('${id}')">
            Descartar
          </button>
        </div>

      </div>
    `;
  },

  togglePostulado(id, nombre, monto) {
    if (this.state.postulated[id]) {
      this.state = Storage.unmarkPostulated(this.state, id);
    } else {
      this.state = Storage.markPostulated(this.state, id, nombre, monto);
    }
    this.actualizarHeader();

    // Recalculate semaforos with new capital available
    const capitalDisponible = Math.max(
      0,
      this.state.capital.total - this.state.capital.committed
    );
    this.licitacionesBase.forEach(lic => {
      lic.semaforo = Calculator.evaluarSemaforo(lic, capitalDisponible);
      lic.yaPostule = !!this.state.postulated[lic.CodigoExterno];
    });

    this.aplicarFiltrosUI();
  },

  descartar(id) {
    if (!confirm('¿Descartar esta licitación? No aparecerá más en el dashboard.')) return;
    this.state = Storage.markDiscarded(this.state, id);
    this.licitacionesBase = this.licitacionesBase.filter(l => l.CodigoExterno !== id);
    this.aplicarFiltrosUI();
  },

  abrirEditarCapital() {
    const modal = document.getElementById('modal-capital');
    document.getElementById('input-capital-total').value = this.state.capital.total;
    document.getElementById('input-capital-pending').value = this.state.capital.pendingCollection;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  },

  cerrarModalCapital() {
    const modal = document.getElementById('modal-capital');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  },

  guardarCapital() {
    const total = parseInt(document.getElementById('input-capital-total').value) || 0;
    const pending = parseInt(document.getElementById('input-capital-pending').value) || 0;
    this.state.capital.total = total;
    this.state.capital.pendingCollection = pending;
    Storage.saveState(this.state);
    this.actualizarHeader();
    this.cerrarModalCapital();
    this.cargarLicitaciones();
  },

  setupEventListeners() {
    document.getElementById('btn-refresh').addEventListener('click', () => this.cargarLicitaciones());

    document.getElementById('btn-edit-capital').addEventListener('click', () => this.abrirEditarCapital());
    document.getElementById('btn-modal-cancel').addEventListener('click', () => this.cerrarModalCapital());
    document.getElementById('btn-modal-save').addEventListener('click', () => this.guardarCapital());
    document.getElementById('modal-capital').addEventListener('click', e => {
      if (e.target === document.getElementById('modal-capital')) this.cerrarModalCapital();
    });

    document.getElementById('filter-solo-rec').addEventListener('change', e => {
      this.filtrosUI.soloRecomendadas = e.target.checked;
      this.aplicarFiltrosUI();
    });

    document.getElementById('filter-comuna').addEventListener('input', e => {
      this.filtrosUI.comuna = e.target.value;
      this.aplicarFiltrosUI();
    });

    document.getElementById('filter-monto-min').addEventListener('change', e => {
      this.filtrosUI.montoMin = parseInt(e.target.value) || 0;
      this.aplicarFiltrosUI();
    });

    document.getElementById('filter-monto-max').addEventListener('change', e => {
      this.filtrosUI.montoMax = parseInt(e.target.value) || 9999999;
      this.aplicarFiltrosUI();
    });

    document.getElementById('filter-dias').addEventListener('change', e => {
      this.filtrosUI.diasBusqueda = parseInt(e.target.value) || 1;
      this.cargarLicitaciones();
    });

    document.getElementById('btn-clear-discarded').addEventListener('click', () => {
      if (confirm('¿Restaurar todas las licitaciones descartadas?')) {
        this.state.discarded = [];
        Storage.saveState(this.state);
        this.cargarLicitaciones();
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => APP.init());
