/* ---------- D-U&I-LIS audio engine ----------
   Stems from kendrick lamar's «u» (275 s) and «i» (233 s), looped in sync within
   each song; every active stem is a voice, so the mix is fully polyphonic.
   All transitions use eased gain ramps.
   Desktop: stems are decoded into buffers — sample-accurate shared loop grid.
   Phones (LIGHT): the same stems run as streaming media elements — hardware
   decoding, almost no memory (decoding 17 five-minute stems to PCM would cost
   over a gigabyte and crackle); a drift guard keeps every song on its grid. */
const STEM_FILES = {
  'u-bass': 'assets/audio/u-bass.m4a', 'u-vox': 'assets/audio/u-vox.m4a',
  'u-gtr': 'assets/audio/u-gtr.m4a', 'u-other': 'assets/audio/u-other.m4a',
  'u-winds': 'assets/audio/u-winds.m4a', 'u-keys': 'assets/audio/u-keys.m4a',
  'u-perc': 'assets/audio/u-perc.m4a', 'u-piano': 'assets/audio/u-piano.m4a',
  'u-drums': 'assets/audio/u-drums.m4a',
  'i-bass': 'assets/audio/i-bass.m4a', 'i-vox': 'assets/audio/i-vox.m4a',
  'i-gtr': 'assets/audio/i-gtr.m4a', 'i-other': 'assets/audio/i-other.m4a',
  'i-winds': 'assets/audio/i-winds.m4a', 'i-keys': 'assets/audio/i-keys.m4a',
  'i-perc': 'assets/audio/i-perc.m4a', 'i-drums': 'assets/audio/i-drums.m4a'
};
/* light mode (phones): the same features, but stems run as streaming media
   elements (hardware decode, near-zero memory) and automation is batched
   looser; the sound and the behaviour stay identical */
const LIGHT = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/* curated mix trim per layer: how loud each instrument sits in a good mix.
   applied inside voice() so every caller (user, autopilot, song switch)
   gets the balanced level automatically */
const TRIM = {
  drums: 1, bass: 1, perc: .8, keys: .88, piano: .9,
  gtr: .88, winds: .82, vox: 1, other: .75
};

/* desktop prefetch: all stems start DOWNLOADING at page load (compressed —
   ~60 MB, no heavy decode); decoding happens on demand after the first gesture,
   three files at a time, so the renderer never chokes and the page stays alive */
const PRE = {};
if (!LIGHT) for (const k in STEM_FILES)
  PRE[k] = fetch(STEM_FILES[k]).then(r => r.arrayBuffer()).catch(() => { delete PRE[k]; });

window.Synth = {
  ctx: null, master: null, filter: null, delayMix: null,
  stems: {},                       // key -> { gain, src | el, ready }
  loading: {},

  audio() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = this.ctx = new AC();
      /* stem gains -> master filter -> master gain -> out;
         a delay line on a side-chain feeds the filter input (echo segment) */
      this.filter = ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 20000;
      this.master = ctx.createGain();
      this.master.gain.value = .95;
      const delay = ctx.createDelay(1), fb = ctx.createGain(), mix = ctx.createGain();
      delay.delayTime.value = .375;
      fb.gain.value = .32;
      mix.gain.value = 0;
      this.delayMix = mix;
      /* the glue with punch: a gentler compressor (slow attack lets the transients
         through), then an air shelf for brightness and makeup gain — the mix stays
         controlled but never sounds muffled, and the accents cut through */
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -12;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 3;
      this.comp.attack.value = .02;
      this.comp.release.value = .25;
      const air = ctx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 8500;
      air.gain.value = 2.5;
      const make = ctx.createGain();
      make.gain.value = 1.3;
      this.filter.connect(this.master).connect(this.comp);
      this.comp.connect(air).connect(make).connect(ctx.destination);
      this.master.connect(delay);
      delay.connect(fb).connect(delay);
      delay.connect(mix).connect(this.filter);
      /* phones: every stem becomes a streaming element, all created and started
         inside THIS first gesture — later plays are then allowed, music answers
         any press, and nothing big ever gets decoded */
      if (LIGHT) Object.keys(STEM_FILES).forEach(k => this._element(k));
      else {
        /* desktop: decode everything, three files at a time — fast, but never
           a CPU/memory storm that could choke the renderer */
        const ks = Object.keys(STEM_FILES);
        let i = 0;
        const next = () => { if (i < ks.length) this.load(ks[i++]).finally(next); };
        next(); next(); next();
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  /* the phone path: one <audio> element per stem through the same gain chain.
     on the unlocking gesture every element plays for a tick and pauses — this
     "unlocks" it, so any later play() is allowed, and silent stems stay paused:
     no noise floor of 17 idle streams (that was the hum), no radio/CPU drain.
     when a stem's voice opens, it joins its song's grid; when it closes, the
     element pauses at the end of the fade. */
  _element(key) {
    if (this.stems[key]) return Promise.resolve(this.stems[key]);
    const el = new Audio(STEM_FILES[key]);
    el.loop = true;
    el.preload = 'none';
    const node = this.ctx.createMediaElementSource(el);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    const duck = this.ctx.createGain();
    duck.gain.value = 1;
    const pump = this.ctx.createGain();
    pump.gain.value = 1;
    node.connect(gain).connect(duck).connect(pump).connect(this.filter);
    const song = key[0];
    this.t0 = this.t0 || {};
    if (this.t0[song] === undefined) this.t0[song] = this.ctx.currentTime;
    if (key.endsWith('drums')) {
      const an = this.ctx.createAnalyser();
      an.fftSize = 256;
      an.smoothingTimeConstant = .45;
      gain.connect(an);
      (this.drumAn = this.drumAn || {})[song] = an;
    }
    const s = { gain, duck, pump, el, ready: true };
    this.stems[key] = s;
    /* unlock trick: start playback in the gesture, then pause once playback
       has ACTUALLY begun (the 'playing' event) — pausing earlier is ignored
       by some browsers. never pause a stem the user has already switched on */
    el.addEventListener('playing', () => {
      if (s.gain.gain.value < .01) { el.pause(); el.currentTime = 0; }
    }, { once: true });
    el.play().catch(() => addEventListener('pointerdown', () => el.play().catch(() => {}), { once: true }));
    /* drift guard: media elements can stall or slip; audible layers are pulled
       back onto their song's grid (only when off by more than 120 ms) */
    if (!this._guard) {
      this._guard = setInterval(() => {
        if (!this.ctx) return;
        for (const k in this.stems) {
          const st = this.stems[k];
          if (!st.el || !st.el.duration || st.el.paused || st.gain.gain.value < .03) continue;
          const exp = (this.ctx.currentTime - this.t0[k[0]]) % st.el.duration;
          if (Math.abs(st.el.currentTime - exp) > .12) st.el.currentTime = exp;
        }
      }, 1500);
    }
    return Promise.resolve(s);
  },

  /* a stem's voice opens: on phones the paused element starts exactly on its
     song's grid; closes: the element pauses once the fade has ended */
  _gate(key, s, opening, dur) {
    if (!s.el) return;
    if (opening) {
      clearTimeout(s._pt);
      if (s.el.paused) {
        if (s.el.duration && this.t0 && this.t0[key[0]] !== undefined)
          s.el.currentTime = (this.ctx.currentTime - this.t0[key[0]]) % s.el.duration;
        s.el.play().catch(() => {});
      }
    } else {
      clearTimeout(s._pt);
      s._pt = setTimeout(() => { if (s.gain.gain.value < .01) s.el.pause(); }, dur * 1000 + 500);
    }
  },

  async load(key) {
    if (LIGHT) return this._element(key);   // phones never decode full stems
    if (this.stems[key]) return this.stems[key];
    if (this.loading[key]) return this.loading[key];
    const ctx = this.ctx;
    /* PRE holds the compressed bytes (downloaded at page load); decode on demand */
    this.loading[key] = (PRE[key] || fetch(STEM_FILES[key]).then(r => r.arrayBuffer()))
      .then(b => ctx.decodeAudioData(b))
      .then(buf => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        const duck = ctx.createGain();   // the smart-balance node: the mix engineer rides it live
        duck.gain.value = 1;
        const pump = ctx.createGain();   // the sidechain node: the kick breathes through it
        pump.gain.value = 1;
        src.connect(gain).connect(duck).connect(pump).connect(this.filter);
        /* phase alignment: all stems of a song share one loop grid, so the
           drums never drift from the bass even when stems stream in later */
        const song = key[0];
        this.t0 = this.t0 || {};
        if (this.t0[song] === undefined) { this.t0[song] = ctx.currentTime; src.start(); }
        else src.start(0, (ctx.currentTime - this.t0[song]) % buf.duration);
        /* the kick analyser: real-time low-band energy of the drums stem
           drives the sidechain pump of its own song */
        if (key.endsWith('drums')) {
          const an = ctx.createAnalyser();
          an.fftSize = 256;
          an.smoothingTimeConstant = .45;
          gain.connect(an);
          (this.drumAn = this.drumAn || {})[song] = an;
        }
        const s = { gain, duck, pump, src, buf, ready: true };
        this.stems[key] = s;
        return s;
      })
      .catch(e => { console.warn('stem failed', key, e); delete this.loading[key]; });
    return this.loading[key];
  },

  /* eased gain ramp (easeInOutQuad) — the “ising” feel: nothing switches abruptly.
     24 steps keep even the longest adaptive fades perfectly smooth
     (10 on phones: still silky, twice lighter on the audio thread) */
  ramp(param, to, dur = 2.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, from = param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(from, t);
    const N = LIGHT ? 10 : 24;
    for (let i = 1; i <= N; i++) {
      const p = i / N, e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      param.linearRampToValueAtTime(from + (to - from) * e, t + p * dur);
    }
  },

  /* set a stem's target level (with its curated mix trim); starts loading if needed.
     a fresh layer enters with a slight accent, then settles into the mix */
  voice(key, level, dur = 2.5) {
    if (!this.ctx) return;
    const to = level * (TRIM[key.slice(2)] || .8);
    if (this.stems[key]) {
      this._gate(key, this.stems[key], to > 0, dur);
      this.accent(this.stems[key].gain.gain, to, dur);
    }
    else if (level > 0) this.load(key).then(s => s && this.accent(s.gain.gain, to, dur + 1));
  },

  accent(param, to, dur) {
    const g = param._ag = (param._ag || 0) + 1;
    const entering = to > 0 && param.value < Math.max(.03, to * .4);
    if (entering) {   // the entrance speaks noticeably louder, then relaxes to its place
      this.ramp(param, to * 1.18, dur * .4);
      setTimeout(() => { if (param._ag === g) this.ramp(param, to, dur * .85); }, dur * .400 * 1000);
    } else this.ramp(param, to, dur);
  },

  /* the smart-balance ride: a separate slow gain per stem, driven by the live
     composition analysis (density, vocals up front) — never fights the fades.
     skips the ride when the layer is already there (saves automation events) */
  duck(key, d, dur = 1.4) {
    if (!this.ctx || !this.stems[key]) return;
    if (Math.abs(this.stems[key].duck.gain.value - d) < .015) return;
    this.ramp(this.stems[key].duck.gain, d, dur);
  },

  /* restart a whole song from the beginning: every stem of it is rewound
     to 0 on a fresh shared loop grid; stems still streaming in join the new grid */
  restart(song) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    this.t0 = this.t0 || {};
    this.t0[song] = t;
    for (const key in this.stems) {
      if (key[0] !== song) continue;
      const s = this.stems[key];
      if (!s || !s.ready) continue;
      if (s.el) { s.el.currentTime = 0; continue; }   // streaming element: just rewind
      try { s.src.stop(); } catch (e) {}
      const src = ctx.createBufferSource();
      src.buffer = s.buf;
      src.loop = true;
      src.connect(s.gain);
      src.start();
      s.src = src;
    }
  },

  /* DJ-style transition sweep: a brief lowpass dip and recovery while the songs
     crossfade (the caller skips it when the user latched the filter segment) */
  transitionFx(dur = 6) {
    if (!this.ctx) return;
    const gen = this._fxGen = (this._fxGen || 0) + 1;
    const f = this.filter.frequency;
    this.ramp(f, 1150, dur * .45);
    /* the recovery fires only if nobody touched the filter in the meantime */
    setTimeout(() => { if (this._fxGen === gen) this.ramp(f, 20000, dur * .55); }, dur * .450 * 1000);
  },

  /* fast sidechain ride: exponential tracking, no ramp staircase */
  pumpTo(key, v) {
    const s = this.stems[key];
    if (this.ctx && s) s.pump.gain.setTargetAtTime(v, this.ctx.currentTime, .035);
  },

  /* the master effects line */
  echo(on) { this.ctx && this.ramp(this.delayMix.gain, on ? .38 : 0, 3); },
  sweep(on) { this._fxGen = (this._fxGen || 0) + 1; this.ctx && this.ramp(this.filter.frequency, on ? 820 : 20000, 3.5); },

  level(key) { return this.stems[key] ? this.stems[key].gain.gain.value : 0; }
};
