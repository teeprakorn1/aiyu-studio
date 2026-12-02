/**
 * @file core/sfx.js — declarative sound-effect cues: line/word-keyed declarations resolved
 * against talk.js, never wall-clock seconds. The runtime only stores data — nothing plays
 * during render (pure-function-of-t law); extraction happens offline:
 * `npm run sfx` (engine/sfx-cues.mjs → engine/sfx-build.py → sfx.wav) feeds mux.mjs.
 *
 * Cue times key off dialogue lines and spoken words so they inherit talk.js timing for
 * free — parallel chunks and re-mixes cannot drift. Declare at style.js top level,
 * next to defineScenes()/setFootnote().
 * @example
 * sfxCue('stamp', 12);                    // stamp lands as line 12 starts
 * sfxCue('paper', 14, { offset: .3 });    // 0.3 s into line 14
 * sfxWord('tick', 9, 'สำคัญ');             // when that word is actually spoken
 */
(() => {

// raw declarations — resolved to absolute times only when sfxCues() is called offline
const cues = [];

/**
 * Declare a sound cue anchored to a dialogue line.
 * @param {string} name - sound name (see docs/authoring/02-dialogue-audio.md for the vocabulary)
 * @param {number} line - dialogue line index (0-based, must exist in talk.js)
 * @param {object} [opts] - options
 * @param {number} [opts.offset=0] - seconds relative to the line start (may be negative)
 * @param {number} [opts.gain=1] - loudness multiplier, 0..∞ (finite)
 * @returns {void}
 * @throws {TypeError} on malformed name/line/gain
 */
function sfxCue(name, line, opts = {}) {
  if (typeof name !== 'string' || !name) throw new TypeError(`sfxCue: name must be a non-empty string, got ${String(name)}`);
  if (!Number.isInteger(line) || line < 0) throw new TypeError(`sfxCue: line must be a non-negative integer index, got ${String(line)}`);
  const offset = opts.offset === undefined ? 0 : opts.offset;
  const gain = opts.gain === undefined ? 1 : opts.gain;
  if (!Number.isFinite(offset)) throw new TypeError(`sfxCue: offset must be finite seconds, got ${String(offset)}`);
  if (!Number.isFinite(gain) || gain < 0) throw new TypeError(`sfxCue: gain must be a finite number >= 0, got ${String(gain)}`);
  cues.push({ name, line, word: null, offset, gain });
}

/**
 * Declare a sound cue anchored to the spoken moment of a word inside a dialogue line.
 * Uses the same fuzzy word matching as rvw() — Thai subword tolerant. Requires real
 * word timing (after mix-studio), not the stub.
 * @param {string} name - sound name
 * @param {number} line - dialogue line index (0-based)
 * @param {string} word - word/keyword to locate inside the line's word timings
 * @param {object} [opts] - same options as sfxCue
 * @returns {void}
 * @throws {TypeError} on malformed arguments
 */
function sfxWord(name, line, word, opts = {}) {
  if (typeof word !== 'string' || !word) throw new TypeError(`sfxWord: word must be a non-empty string, got ${String(word)}`);
  sfxCue(name, line, opts);
  cues[cues.length - 1].word = word;
}

/**
 * Resolve all declared cues to absolute times against talk.js.
 * Pure function of registry + talk.js — call it only from the offline extraction
 * step (or tests), never per frame.
 * @returns {Array<[number, string, number]>} sorted [timeSeconds, name, gain] triples
 * @throws {Error} when a cue's line index is out of range or its word is unmatched —
 *   declaration errors must surface loudly at build time, not silently drop sound
 */
function sfxCues() {
  return cues.map(c => {
    const ln = L[c.line];
    if (!ln) throw new Error(`sfx cue '${c.name}': line ${c.line} out of range (${L.length} dialogue lines)`);
    let t;
    if (c.word != null) {
      t = wordT(ln, c.word);
      if (t == null) throw new Error(`sfx cue '${c.name}': word '${c.word}' not found in line ${c.line} — check dialogue.txt wording and word timings`);
    } else {
      t = ln.t0 + c.offset;
    }
    return [Math.max(0, t), c.name, c.gain];
  }).sort((a, b) => a[0] - b[0]);
}

Object.assign(globalThis, { sfxCue, sfxWord, sfxCues });
})();
