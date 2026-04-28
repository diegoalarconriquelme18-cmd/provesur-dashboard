const STORAGE_KEY = 'provesur_dashboard_v1';

const Storage = {
  getState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this.defaultState();
      const parsed = JSON.parse(raw);
      return { ...this.defaultState(), ...parsed };
    } catch {
      return this.defaultState();
    }
  },

  defaultState() {
    return {
      capital: {
        total: 500000,
        committed: 0,
        pendingCollection: 0
      },
      postulated: {},
      discarded: []
    };
  },

  saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Error saving state:', e);
    }
  },

  markPostulated(state, id, nombre, monto) {
    const capitalComprometido = Math.round(monto * 0.65);
    state.postulated[id] = {
      date: new Date().toISOString(),
      monto,
      nombre,
      capitalComprometido,
      cobrado: false
    };
    state.capital.committed = this.calcCommitted(state);
    this.saveState(state);
    return state;
  },

  unmarkPostulated(state, id) {
    delete state.postulated[id];
    state.capital.committed = this.calcCommitted(state);
    this.saveState(state);
    return state;
  },

  markCobrado(state, id) {
    if (state.postulated[id]) {
      state.postulated[id].cobrado = true;
      state.capital.pendingCollection = Math.max(
        0,
        state.capital.pendingCollection - (state.postulated[id].monto || 0)
      );
      state.capital.committed = this.calcCommitted(state);
      this.saveState(state);
    }
    return state;
  },

  markDiscarded(state, id) {
    if (!state.discarded.includes(id)) {
      state.discarded.push(id);
    }
    this.saveState(state);
    return state;
  },

  unmarkDiscarded(state, id) {
    state.discarded = state.discarded.filter(d => d !== id);
    this.saveState(state);
    return state;
  },

  updateCapital(state, total) {
    state.capital.total = parseInt(total) || 0;
    this.saveState(state);
    return state;
  },

  calcCommitted(state) {
    return Object.values(state.postulated)
      .filter(p => !p.cobrado)
      .reduce((sum, p) => sum + (p.capitalComprometido || 0), 0);
  }
};
