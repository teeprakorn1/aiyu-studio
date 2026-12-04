/**
 * @file core/registry.js — explicit runtime configuration and renderer registry.
 * Classic-script safe: exports through globalThis without creating lexical globals.
 */
(() => {
  const state = {
    characters: {}, people: {}, scenes: null, sourceChips: [], sourceChipLayout: sourceChipLayout(), footnote: '', portrait: null, overlays: [],
  };
  const obj = v => { if (!v || typeof v !== 'object') throw new Error('registry value must be an object'); return v; };

  /**
   * Register mascot/presenter character configurations.
   * @param {Record<string, object>} map character id → colors/features config
   * @returns {void}
   */
  function defineCharacters(map) { Object.assign(state.characters, obj(map)); }

  /**
   * Register realistic `personTH()` character configurations.
   * @param {Record<string, object>} map character id → skin/hair/cloth config
   * @returns {void}
   */
  function definePeople(map) { Object.assign(state.people, obj(map)); }

  /**
   * Register scene boundaries in increasing line order. Each number is the first dialogue
   * line of the next scene; the final row must use `Infinity`.
   * @param {Array<[number, Function]>} rows `[nextSceneFirstLine, sceneFn]` pairs; line numbers are dialogue indexes
   * @returns {void}
   */
  function defineScenes(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.some(r => !Array.isArray(r) || typeof r[1] !== 'function' || typeof r[0] !== 'number')) throw new Error('defineScenes expects [[line, sceneFn], ...]');
    rows.slice(0, -1).forEach(([till]) => { if (!Number.isInteger(till) || till < 1) throw new Error(`defineScenes boundary ${till} must be a whole dialogue line index >= 1 (the first line of the next scene)`); });
    for (let i = 1; i < rows.length; i++) if (!(rows[i][0] > rows[i - 1][0])) throw new Error('defineScenes rows must be sorted by increasing line index');
    if (rows[rows.length - 1][0] !== Infinity) throw new Error('defineScenes must end with Infinity');
    state.scenes = rows.slice();
  }

  /**
   * Register source-chip rows and optionally override their deterministic layout.
   * @param {Array<[number, number, string]>} rows `[firstLine, lastLine, label]` inclusive line indexes
   * @param {{top?:number, step?:number, fontSize?:number, smallFontSize?:number, pillHeight?:number, widthPad?:number, dotOffset?:number, dotRadius?:number, textOffsetX?:number, textOffsetY?:number, alpha?:number, fontWeight?:number}} [layout] optional px/alpha overrides; defaults preserve the standard lower-third chip style
   * @returns {void}
   */
  function defineSourceChips(rows, layout = null) {
    state.sourceChips = Array.isArray(rows) ? rows.slice() : [];
    state.sourceChipLayout = sourceChipLayout(layout || {});
  }

  /** Validate and normalize the optional source-chip layout object. */
  function sourceChipLayout(layout = {}) {
    if (!layout || typeof layout !== 'object' || Array.isArray(layout)) throw new Error('source chip layout must be an object');
    const landscape = W > H;
    const numeric = landscape ? {
      top: Math.round(H * .075), step: 42, fontSize: 20, smallFontSize: 18, pillHeight: 38,
      widthPad: 46, dotOffset: 20, dotRadius: 5, textOffsetX: 8, textOffsetY: 8,
    } : {
      top: 300, step: 54, fontSize: 26, smallFontSize: 24, pillHeight: 48,
      widthPad: 58, dotOffset: 25, dotRadius: 5, textOffsetX: 10, textOffsetY: 10,
    };
    const allowed = new Set([...Object.keys(numeric), 'alpha', 'fontWeight']);
    for (const key of Object.keys(layout)) {
      if (!allowed.has(key)) throw new Error(`unknown source chip layout field: ${key}`);
    }
    const out = { ...numeric, alpha: .68, fontWeight: 700 };
    for (const key of Object.keys(numeric)) {
      if (layout[key] === undefined) continue;
      if (!Number.isFinite(layout[key])) throw new Error(`source chip layout ${key} must be a finite number`);
      out[key] = layout[key];
    }
    for (const key of ['step', 'fontSize', 'smallFontSize', 'pillHeight', 'dotRadius']) {
      if (!(out[key] > 0)) throw new Error(`source chip layout ${key} must be greater than zero`);
    }
    for (const key of ['top', 'widthPad', 'dotOffset', 'textOffsetX', 'textOffsetY']) {
      if (!(out[key] >= 0)) throw new Error(`source chip layout ${key} must be zero or greater`);
    }
    if (layout.alpha !== undefined) {
      if (!Number.isFinite(layout.alpha) || layout.alpha < 0 || layout.alpha > 1) throw new Error('source chip layout alpha must be between 0 and 1');
      out.alpha = layout.alpha;
    }
    if (layout.fontWeight !== undefined) {
      if (!Number.isFinite(layout.fontWeight) || layout.fontWeight < 100 || layout.fontWeight > 900) throw new Error('source chip layout fontWeight must be a CSS weight from 100 to 900');
      out.fontWeight = layout.fontWeight;
    }
    return out;
  }

  /**
   * Set the persistent footnote/attribution text.
   * @param {string} text footnote text, or empty string to hide it
   * @returns {void}
   */
  function setFootnote(text) { state.footnote = String(text || ''); }

  /**
   * Register the features-layer portrait renderer used by cards.
   * @param {Function} fn renderer `(characterConfig)` drawn in the caller's current transformed coordinate space
   * @returns {void}
   */
  function registerPortraitRenderer(fn) {
    if (typeof fn !== 'function') throw new Error('portrait renderer must be a function');
    state.portrait = fn;
  }

  /**
   * Resolve a registered mascot/presenter character.
   * @param {string} id character id registered with `defineCharacters()`
   * @returns {object} character configuration
   */
  function characterOf(id) {
    const c = state.characters[id];
    if (!c) throw new Error(`unknown character '${id}' — register it with defineCharacters()`);
    return c;
  }

  /**
   * Resolve a registered `personTH()` character.
   * @param {string} id character id registered with `definePeople()`
   * @returns {object} realistic-person configuration
   */
  function personConfigOf(id) {
    const c = state.people[id];
    if (!c) throw new Error(`unknown personTH character '${id}' — register it with definePeople()`);
    return c;
  }

  /**
   * Read the shared runtime configuration state. Intended for core/features integration, not story authoring.
   * @returns {{characters:object, people:object, scenes:Array|null, sourceChips:Array, sourceChipLayout:object, footnote:string, portrait:Function|null}}
   */
  function runtimeConfig() { return state; }

  /**
   * Register a draw stage that runs after the scene and source chips, before the footnote.
   * @param {number} order - ascending stage order; subtitles register at 20
   * @param {Function} fn - overlay `(shot)` drawing into the current canvas state
   * @returns {void}
   */
  function registerOverlay(order, fn) {
    if (typeof fn !== 'function') throw new Error('overlay must be a function');
    state.overlays.push({ order, fn });
    state.overlays.sort((a, b) => a.order - b.order);
  }

  /**
   * Draw the registered portrait for a character, failing loudly when no renderer is loaded.
   * @param {object} c - character configuration from defineCharacters()
   * @returns {void}
   */
  function renderPortrait(c) {
    if (!state.portrait) throw new Error('no portrait renderer registered — load features/character.js before features/cards.js');
    state.portrait(c);
  }

  Object.assign(globalThis, {
    defineCharacters, definePeople, defineScenes, defineSourceChips, setFootnote,
    registerPortraitRenderer, characterOf, personConfigOf, runtimeConfig, registerOverlay, renderPortrait,
  });
})();
