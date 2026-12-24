window.RA = window.RA || {};

(function (RA) {
  RA.createAudio = function () {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    const sfx = ctx.createGain();
    sfx.gain.value = 1;
    sfx.connect(master);

    let noiseBuf = null;
    function noiseBuffer() {
      if (noiseBuf) return noiseBuf;
      const n = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
      return buf;
    }

    function envGain(t, a, h, rel, peak) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.55), t + a + h);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + rel);
      return g;
    }

    function tone(freq, type, dur, peak, slide) {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      o.type = type || "square";
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
      const g = envGain(t, 0.008, dur * 0.22, dur * 0.7, peak);
      o.connect(g);
      g.connect(sfx);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    function noiseBurst(dur, peak, hpFreq, lpFreq) {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer();
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = hpFreq || 400;
      let node = hp;
      src.connect(hp);
      if (lpFreq) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = lpFreq;
        hp.connect(lp);
        node = lp;
      }
      const g = envGain(t, 0.004, dur * 0.12, dur * 0.82, peak);
      node.connect(g);
      g.connect(sfx);
      src.start(t);
      src.stop(t + dur + 0.05);
    }

    let chargeOsc = null, chargeGain = null, chargeFilt = null;
    let stingerHold = 0;

    const musicBus = ctx.createGain();
    musicBus.gain.value = 0.62;
    musicBus.connect(master);

    const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    function midiOf(name) {
      const m = /^([A-G])([#b]?)(-?\d+)$/.exec(name);
      if (!m) throw new Error("bad note " + name);
      let semi = SEMI[m[1]];
      if (m[2] === "#") semi += 1;
      else if (m[2] === "b") semi -= 1;
      return (parseInt(m[3], 10) + 1) * 12 + semi;
    }
    function hz(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }
    function eighths(str, expect) {
      const out = [];
      const parts = str.trim().split(/\s+/);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p === "|") continue;
        out.push(p === "." ? 0 : midiOf(p));
      }
      if (expect && out.length !== expect) throw new Error("phrase " + out.length + " != " + expect);
      return out;
    }
    function chordMidi(rows) {
      return rows.map((row) => row.map(midiOf));
    }

    const BARS = 64;
    const SCORES = {
      menu: {
        id: "menu",
        bpm: 84,
        level: 0.92,
        cutoff: 2600,
        melWave: "triangle",
        melHold: 1.7,
        melPeak: 0.07,
        bassWave: "sine",
        bassHold: 1.35,
        bassPeak: 0.11,
        padHold: 7.4,
        padPeak: 0.04,
        pulseEvery: 2,
        pulsePeak: 0.045,
        melody: eighths(
          "A4 . C5 . E5 . D5 C5 | A4 . C5 . F5 . E5 C5 | G4 . C5 . E5 . D5 B4 | G4 . B4 . D5 . B4 G4 | " +
          "A4 . E5 . C5 . A4 . | A4 . C5 F5 . E5 . C5 | D5 . A4 . F4 . E4 D4 | E4 . G#4 . B4 . E5 .",
          BARS
        ),
        bass: eighths(
          "A2 . E3 . A2 . A3 . | F2 . C3 . F2 . F3 . | C2 . G2 . C2 . C3 . | G2 . D3 . G2 . G3 . | " +
          "A2 . E3 . A2 . C3 . | F2 . C3 . A2 . F2 . | D2 . A2 . F2 . D2 . | E2 . B2 . G#2 . E2 .",
          BARS
        ),
        chords: chordMidi([
          ["A3", "C4", "E4"],
          ["F3", "A3", "C4"],
          ["C3", "E3", "G3"],
          ["G3", "B3", "D4"],
          ["A3", "C4", "E4"],
          ["F3", "A3", "C4"],
          ["D3", "F3", "A3"],
          ["E3", "G#3", "B3"],
        ]),
      },
      foundry: {
        id: "foundry",
        bpm: 108,
        level: 0.8,
        cutoff: 980,
        melWave: "triangle",
        melHold: 1.15,
        melPeak: 0.055,
        bassWave: "sawtooth",
        bassHold: 0.72,
        bassPeak: 0.07,
        padHold: 6.5,
        padPeak: 0.03,
        pulseEvery: 2,
        pulsePeak: 0.1,
        hat: true,
        melody: eighths(
          "D4 F4 . D4 C4 . Eb4 D4 | D4 . F4 G4 A4 . G4 F4 | D4 F4 Bb4 . A4 . G4 F4 | E4 . G4 E4 D4 . C4 D4 | " +
          "D4 . A4 . F4 . D4 . | Bb3 . D4 F4 . D4 . Bb3 | G3 Bb3 D4 . Bb3 . G3 . | A3 C4 E4 . A4 . E4 A3",
          BARS
        ),
        bass: eighths(
          "D2 . D2 A2 . D2 F2 D2 | D2 . D2 C3 . A2 . G2 | Bb2 . Bb2 F2 . D3 . Bb2 | C2 . C2 G2 . E2 . C2 | " +
          "D2 . A2 . D3 . F2 D2 | Bb2 . D3 . F3 . D3 Bb2 | G2 . Bb2 . D3 . Bb2 G2 | A2 . E2 . A2 C#3 . E2",
          BARS
        ),
        chords: chordMidi([
          ["D3", "F3", "A3"],
          ["D3", "F3", "A3"],
          ["Bb3", "D4", "F4"],
          ["C3", "E3", "G3"],
          ["D3", "F3", "A3"],
          ["Bb3", "D4", "F4"],
          ["G3", "Bb3", "D4"],
          ["A3", "C#4", "E4"],
        ]),
      },
      aether: {
        id: "aether",
        bpm: 94,
        level: 0.84,
        cutoff: 6400,
        melWave: "sine",
        melHold: 2.4,
        melPeak: 0.06,
        bassWave: "sine",
        bassHold: 2.2,
        bassPeak: 0.09,
        padHold: 7.6,
        padPeak: 0.028,
        pulseEvery: 8,
        pulsePeak: 0.04,
        pingEvery: 8,
        melody: eighths(
          "E5 . . G#5 . B5 . . | G#5 . E5 . C#5 . . . | A4 . C#5 . E5 . . A#4 | B4 . F#5 . D#5 . B4 . | " +
          "E5 . . . B4 . G#4 . | A4 . B4 . C#5 . E5 . | F#5 . E5 . C#5 . . . | B4 . D#5 . F#5 . E5 .",
          BARS
        ),
        bass: eighths(
          "E2 . . . B2 . . . | C#2 . . . G#2 . . . | A2 . . . E3 . . . | B2 . . . F#2 . . . | " +
          "E2 . . . B2 . . . | A2 . . . E2 . . . | F#2 . . . C#2 . . . | B2 . . . F#2 . . .",
          BARS
        ),
        chords: chordMidi([
          ["E4", "B4", "G#5"],
          ["C#4", "G#4", "E5"],
          ["A4", "C#5", "E5"],
          ["B4", "D#5", "F#5"],
          ["E4", "B4", "G#5"],
          ["A4", "C#5", "E5"],
          ["F#4", "A4", "C#5"],
          ["B4", "D#5", "F#5"],
        ]),
      },
      warehouse: {
        id: "warehouse",
        bpm: 100,
        level: 0.8,
        cutoff: 1500,
        melWave: "square",
        melHold: 1.0,
        melPeak: 0.042,
        bassWave: "sine",
        bassHold: 1.15,
        bassPeak: 0.085,
        padHold: 6.0,
        padPeak: 0.03,
        pulseEvery: 4,
        pulsePeak: 0.065,
        melody: eighths(
          "G4 . Bb4 D5 . Bb4 . G4 | D5 . C5 Bb4 . G4 . F4 | Eb4 G4 . Bb4 . G4 Eb4 . | D4 . F4 A4 . F4 . D4 | " +
          "Eb4 . G4 Bb4 . G4 . Eb4 | F4 . Bb4 D5 . Bb4 . F4 | C5 . A4 F4 . A4 . C5 | D5 . A4 F#4 . D4 . A4",
          BARS
        ),
        bass: eighths(
          "G2 . D2 G2 . Bb2 D3 . | C2 . G2 C2 . Eb2 G2 . | Eb2 . Bb2 Eb2 . G2 Bb2 . | D2 . A2 D2 . F#2 A2 . | " +
          "Eb2 . Bb2 Eb3 . Bb2 . G2 | Bb2 . F2 Bb2 . D3 F3 . | F2 . C2 F2 . A2 C3 . | D2 . A2 D3 . F#2 . A2",
          BARS
        ),
        chords: chordMidi([
          ["G3", "Bb3", "D4"],
          ["C3", "Eb3", "G3"],
          ["Eb3", "G3", "Bb3"],
          ["D3", "F#3", "A3"],
          ["Eb3", "G3", "Bb3"],
          ["Bb3", "D4", "F4"],
          ["F3", "A3", "C4"],
          ["D3", "F#3", "A3"],
        ]),
      },
      carrier: {
        id: "carrier",
        bpm: 76,
        level: 0.82,
        cutoff: 2200,
        melWave: "sine",
        melHold: 2.2,
        melPeak: 0.055,
        bassWave: "sine",
        bassHold: 2.0,
        bassPeak: 0.09,
        padHold: 7.8,
        padPeak: 0.03,
        pulseEvery: 8,
        pulsePeak: 0.04,
        melody: eighths(
          "C4 . Eb4 . G4 . F4 Eb4 | C4 . Eb4 . Ab4 . G4 Eb4 | Bb3 . Eb4 . G4 . F4 D4 | C4 . D4 . F4 . Eb4 C4 | " +
          "G4 . C5 . Eb5 . C5 . | Ab4 . C5 . Eb5 . Bb4 G4 | F4 . Ab4 . C5 . Ab4 F4 | Eb4 . G4 . Bb4 . G4 Eb4",
          BARS
        ),
        bass: eighths(
          "C2 . G2 . C2 . Eb2 . | Ab2 . Eb2 . Ab2 . C3 . | Eb2 . Bb2 . Eb2 . G2 . | F2 . C2 . F2 . Ab2 . | " +
          "C2 . G2 . C3 . Eb2 . | Ab2 . Eb2 . C2 . Ab2 . | F2 . C2 . Ab2 . F2 . | Eb2 . Bb2 . G2 . Eb2 .",
          BARS
        ),
        chords: chordMidi([
          ["C3", "Eb3", "G3"],
          ["Ab3", "C4", "Eb4"],
          ["Eb3", "G3", "Bb3"],
          ["F3", "Ab3", "C4"],
          ["C3", "Eb3", "G3"],
          ["Ab3", "C4", "Eb4"],
          ["F3", "Ab3", "C4"],
          ["Eb3", "G3", "Bb3"],
        ]),
      },
      mire: {
        id: "mire",
        bpm: 76,
        level: 0.8,
        cutoff: 1800,
        melWave: "sine",
        melHold: 2.6,
        melPeak: 0.05,
        bassWave: "sine",
        bassHold: 2.4,
        bassPeak: 0.08,
        padHold: 8.2,
        padPeak: 0.035,
        pulseEvery: 4,
        pulsePeak: 0.03,
        melody: eighths(
          "A4 . C5 . E5 . D5 C5 | A4 . G4 . E4 . D4 C4 | D4 . F4 . A4 . G4 E4 | C4 . E4 . G4 . E4 C4 | " +
          "A4 . C5 . E5 . C5 A4 | G4 . B4 . D5 . B4 G4 | E4 . G4 . A4 . G4 E4 | A4 . E4 . C4 . A3 .",
          BARS
        ),
        bass: eighths(
          "A2 . E2 . A2 . E2 . | A2 . E2 . A2 . G2 E2 | D2 . A2 . D2 . A2 . | C2 . G2 . C2 . G2 . | " +
          "A2 . E2 . A2 . C3 . | G2 . D2 . G2 . D2 . | E2 . B2 . E2 . G2 . | A2 . E2 . A2 . A2 .",
          BARS
        ),
        chords: chordMidi([
          ["A3", "C4", "E4"],
          ["A3", "C4", "E4"],
          ["D3", "F3", "A3"],
          ["C3", "E3", "G3"],
          ["A3", "C4", "E4"],
          ["G3", "B3", "D4"],
          ["E3", "G3", "B3"],
          ["A3", "C4", "E4"],
        ]),
      },
    };

    let music = null;
    let musicWanted = true;

    function voiceAt(when, dest, freq, type, dur, peak, slide) {
      const o = ctx.createOscillator();
      o.type = type || "sine";
      o.frequency.setValueAtTime(Math.max(30, freq), when);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), when + Math.min(0.14, dur));
      const g = ctx.createGain();
      const attack = Math.min(0.04, Math.max(0.006, dur * 0.12));
      const rel = Math.max(0.05, dur * 0.35);
      const peakAt = Math.max(0.0002, peak);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peakAt, when + attack);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakAt * 0.62), when + Math.max(attack + 0.02, dur));
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur + rel);
      o.connect(g);
      g.connect(dest);
      o.start(when);
      o.stop(when + dur + rel + 0.03);
    }

    function hatAt(when, dest) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer();
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 5500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.03, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(dest);
      src.start(when);
      src.stop(when + 0.06);
    }

    function scheduleStep(score, index, when, dest) {
      const eighth = 60 / score.bpm / 2;
      const i = index % BARS;
      if (score.melody[i]) {
        voiceAt(when, dest, hz(score.melody[i]), score.melWave, eighth * score.melHold, score.melPeak);
      }
      if (score.bass[i]) {
        voiceAt(when, dest, hz(score.bass[i]), score.bassWave, eighth * score.bassHold, score.bassPeak);
      }
      if (i % 8 === 0) {
        const chord = score.chords[(i / 8) | 0];
        for (let c = 0; c < chord.length; c++) {
          const f = hz(chord[c]);
          voiceAt(when, dest, f, "sine", eighth * score.padHold, score.padPeak);
          voiceAt(when, dest, f * 1.004, "sine", eighth * score.padHold, score.padPeak * 0.45);
        }
      }
      if (score.pulseEvery && i % score.pulseEvery === 0) {
        voiceAt(when, dest, 128, "sine", 0.12, score.pulsePeak, 46);
      }
      if (score.hat && i % 2 === 1) hatAt(when, dest);
      if (score.pingEvery && i % score.pingEvery === 4) {
        voiceAt(when, dest, hz(91), "sine", 0.22, 0.028);
      }
    }

    function stopBed(entry, fade) {
      if (!entry) return;
      entry.alive = false;
      clearInterval(entry.timer);
      const t = ctx.currentTime;
      const g = entry.bed.gain;
      const now = Math.max(0.0001, g.value || 0.0001);
      g.cancelScheduledValues(t);
      g.setValueAtTime(now, t);
      g.exponentialRampToValueAtTime(0.0001, t + fade);
      const bed = entry.bed;
      const shape = entry.shape;
      setTimeout(() => {
        try { bed.disconnect(); } catch (e) { /* already gone */ }
        try { shape.disconnect(); } catch (e) { /* already gone */ }
      }, fade * 1000 + 80);
    }

    function startScore(score) {
      this.resume();
      if (!musicWanted) return;
      if (music && music.id === score.id && music.alive) return;
      stopBed(music, 0.45);
      const bed = ctx.createGain();
      const shape = ctx.createBiquadFilter();
      shape.type = "lowpass";
      shape.frequency.value = score.cutoff;
      shape.Q.value = 0.6;
      bed.connect(shape);
      shape.connect(musicBus);
      const t0 = ctx.currentTime;
      bed.gain.setValueAtTime(0.0001, t0);
      bed.gain.exponentialRampToValueAtTime(score.level, t0 + 0.7);
      const eighth = 60 / score.bpm / 2;
      const entry = { id: score.id, bed, shape, alive: true, timer: 0 };
      let next = t0 + 0.06;
      let cursor = 0;
      const tick = () => {
        if (!entry.alive) return;
        if (next < ctx.currentTime - 0.04) next = ctx.currentTime + 0.02;
        let guard = 0;
        while (entry.alive && next < ctx.currentTime + 0.22 && guard < 8) {
          scheduleStep(score, cursor, next, bed);
          cursor = (cursor + 1) % BARS;
          next += eighth;
          guard++;
        }
      };
      entry.timer = setInterval(tick, 50);
      tick();
      music = entry;
    }

    return {
      resume() {
        if (ctx.state === "suspended") ctx.resume();
      },
      shot(kind) {
        this.resume();
        if (kind === "enforcer") {
          tone(220, "square", 0.07, 0.16, 90);
          tone(1400, "triangle", 0.04, 0.06);
          noiseBurst(0.08, 0.28, 1200, 5000);
        } else if (kind === "shock") {
          tone(90, "sawtooth", 0.16, 0.14, 40);
          tone(920, "square", 0.1, 0.1, 1800);
          tone(2400, "square", 0.05, 0.05);
          noiseBurst(0.1, 0.16, 800, 6000);
        } else if (kind === "orb") {
          tone(180, "sine", 0.28, 0.18, 90);
          tone(540, "triangle", 0.2, 0.08);
        } else if (kind === "shard") {
          noiseBurst(0.22, 0.45, 180, 2400);
          tone(70, "square", 0.2, 0.24, 35);
          tone(300, "sawtooth", 0.08, 0.08);
        } else if (kind === "rocket") {
          noiseBurst(0.18, 0.22, 200, 1800);
          tone(110, "sawtooth", 0.22, 0.16, 55);
          tone(420, "triangle", 0.12, 0.06, 180);
        } else if (kind === "stinger") {
          noiseBurst(0.045, 0.16, 1600, 7000);
          tone(280, "square", 0.04, 0.07, 160);
        } else if (kind === "sludge") {
          tone(70, "sine", 0.22, 0.2, 40);
          noiseBurst(0.16, 0.18, 60, 500);
        } else if (kind === "rail") {
          tone(180, "sawtooth", 0.22, 0.2, 70);
          tone(1600, "square", 0.14, 0.12, 400);
          tone(3200, "triangle", 0.08, 0.07);
          noiseBurst(0.16, 0.28, 400, 8000);
        } else if (kind === "nova") {
          tone(38, "sine", 0.7, 0.32, 22);
          tone(90, "sawtooth", 0.4, 0.16, 40);
          noiseBurst(0.5, 0.4, 40, 900);
        } else if (kind === "gauntlet") {
          tone(70, "square", 0.14, 0.24, 36);
          noiseBurst(0.1, 0.26, 80, 800);
          tone(400, "triangle", 0.08, 0.08);
        } else {
          noiseBurst(0.08, 0.16, 400, 3000);
        }
      },
      explode(size) {
        this.resume();
        const s = Math.max(0.4, size);
        noiseBurst(0.32 + s * 0.12, 0.3 + s * 0.1, 40, 1200);
        tone(48 / (s * 0.4 + 0.5), "sine", 0.38, 0.26);
        tone(90, "sawtooth", 0.18, 0.1, 40);
      },
      pickup() {
        this.resume();
        tone(740, "square", 0.07, 0.1);
        tone(1180, "square", 0.1, 0.08);
      },
      itemSoon(kind) {
        this.resume();
        if (kind === "nova") {
          tone(196, "sine", 0.2, 0.12, 392);
          tone(392, "triangle", 0.24, 0.08);
        } else if (kind === "mega") {
          tone(880, "sine", 0.12, 0.1);
          tone(1320, "sine", 0.16, 0.08);
        } else {
          tone(660, "square", 0.08, 0.07);
          tone(990, "triangle", 0.14, 0.06);
        }
      },
      jump() { this.resume(); tone(240, "sine", 0.07, 0.07, 140); },
      land() { this.resume(); noiseBurst(0.09, 0.14, 120, 700); },
      hurt(sev) {
        this.resume();
        const s = Math.max(0.45, Math.min(1.7, (sev || 22) / 26));
        tone(170 / s, "sawtooth", 0.09 + s * 0.05, 0.18, 55);
        tone(62, "sine", 0.16, 0.12, 36);
        noiseBurst(0.07 + s * 0.05, 0.14, 160, 1500);
      },
      die() { this.resume(); tone(90, "sine", 0.45, 0.18, 40); noiseBurst(0.32, 0.22, 80, 900); },
      playerDown() {
        this.resume();
        tone(96, "sine", 0.62, 0.22, 40);
        tone(52, "sine", 1.15, 0.2, 28);
        tone(210, "triangle", 0.22, 0.06, 70);
        noiseBurst(0.48, 0.3, 60, 780);
      },
      click() { this.resume(); tone(420, "square", 0.035, 0.05); },
      combo() {
        this.resume();
        tone(220, "sawtooth", 0.28, 0.2, 80);
        tone(880, "square", 0.18, 0.12);
        tone(1760, "triangle", 0.12, 0.08);
        noiseBurst(0.24, 0.28, 200, 4000);
      },
      hit(kill) {
        this.resume();
        if (kill) {
          tone(720, "square", 0.07, 0.09);
          tone(1440, "square", 0.06, 0.07);
        } else {
          tone(1560, "square", 0.03, 0.055);
          tone(2300, "triangle", 0.028, 0.04);
        }
      },
      announce() {
        this.resume();
        tone(520, "square", 0.08, 0.08);
        tone(780, "square", 0.1, 0.07);
      },
      chargeStart() {
        this.resume();
        this.chargeStop();
        const t = ctx.currentTime;
        chargeOsc = ctx.createOscillator();
        chargeOsc.type = "sawtooth";
        chargeOsc.frequency.value = 220;
        chargeFilt = ctx.createBiquadFilter();
        chargeFilt.type = "lowpass";
        chargeFilt.frequency.value = 800;
        chargeGain = ctx.createGain();
        chargeGain.gain.value = 0.0001;
        chargeOsc.connect(chargeFilt);
        chargeFilt.connect(chargeGain);
        chargeGain.connect(sfx);
        chargeOsc.start(t);
        chargeGain.gain.exponentialRampToValueAtTime(0.08, t + 0.08);
      },
      chargeUpdate(frac) {
        if (!chargeOsc) return;
        chargeOsc.frequency.setTargetAtTime(220 + frac * 1400, ctx.currentTime, 0.05);
        if (chargeFilt) chargeFilt.frequency.setTargetAtTime(800 + frac * 2400, ctx.currentTime, 0.05);
      },
      chargeStop() {
        if (!chargeOsc) return;
        try {
          const t = ctx.currentTime;
          chargeGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          chargeOsc.stop(t + 0.08);
        } catch (e) { /* already stopped */ }
        chargeOsc = null;
        chargeGain = null;
        chargeFilt = null;
      },
      musicMenu() {
        if (!musicWanted) { stopBed(music, 0.25); music = null; return; }
        startScore.call(this, SCORES.menu);
      },
      musicMatch(mapId) {
        const custom = RA.customMaps && RA.customMaps[mapId];
        const sky = custom && RA.THEMES && RA.THEMES[custom.theme] ? RA.THEMES[custom.theme].sky : mapId;
        const score = SCORES[sky] || (sky === "aether-night" ? SCORES.aether : SCORES.foundry);
        if (!musicWanted) { stopBed(music, 0.25); music = null; return; }
        if (music && music.id === score.id) music.alive = false;
        startScore.call(this, score);
      },
      setMusic(on) {
        musicWanted = !!on;
        this.resume();
        const t = ctx.currentTime;
        const g = musicBus.gain;
        g.cancelScheduledValues(t);
        const now = Math.max(0.0001, g.value || 0.0001);
        g.setValueAtTime(now, t);
        g.exponentialRampToValueAtTime(musicWanted ? 0.62 : 0.0001, t + 0.18);
        if (!musicWanted) { stopBed(music, 0.2); music = null; }
      },
      musicOn() { return musicWanted; },
      stopMusic() { stopBed(music, 0.3); music = null; },
    };
  };
})(window.RA);
