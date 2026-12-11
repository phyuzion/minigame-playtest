
// ============================================================
//  RHYTHM GAME - game.js
//  Cấu trúc: AudioEngine → BeatMap → NoteManager → Renderer → InputHandler → GameState
// ============================================================

// ===== CONSTANTS =====
const LANES = 4;
const LANE_KEYS = ['d', 'f', 'j', 'k'];
const LANE_COLORS = ['#ff4d6d', '#4dff88', '#4d9fff', '#ffd700'];
const LANE_COLORS_DIM = ['#7a1a2e', '#1a7a3a', '#1a3a7a', '#7a6600'];

const JUDGMENT = {
  PERFECT: { name: 'PERFECT', window: 50,  score: 300, color: '#ffd700', accuracy: 1.0 },
  GREAT:   { name: 'GREAT',   window: 100, score: 200, color: '#4dff88', accuracy: 0.8 },
  GOOD:    { name: 'GOOD',    window: 150, score: 100, color: '#4d9fff', accuracy: 0.5 },
  MISS:    { name: 'MISS',    window: 200, score: 0,   color: '#ff4d4d', accuracy: 0.0 },
};

// ===== SONG DEFINITIONS =====
// Notes: [time_ms, lane (0-3)]
// Beatmaps are generated procedurally from BPM patterns
function generateBeatmap(bpm, patterns, durationMs) {
  const beatMs = (60 / bpm) * 1000;
  const notes = [];
  let t = 1500; // start delay
  let patIdx = 0;
  while (t < durationMs - 1000) {
    const pattern = patterns[patIdx % patterns.length];
    for (const [offset, lane] of pattern) {
      const noteTime = t + offset * beatMs;
      if (noteTime < durationMs - 500) {
        notes.push({ time: noteTime, lane, hit: false, missed: false });
      }
    }
    t += beatMs * 2;
    patIdx++;
  }
  return notes.sort((a, b) => a.time - b.time);
}

const SONGS = [
  {
    name: 'Rock Beat',
    bpm: 120,
    icon: '🎸',
    duration: 60000,
    get notes() {
      return generateBeatmap(120, [
        [[0,0],[0.5,2],[1,1],[1.5,3]],
        [[0,2],[0.5,0],[1,3],[1.5,1]],
        [[0,0],[0.25,1],[0.5,2],[0.75,3],[1,0],[1.5,2]],
        [[0,1],[0.5,3],[1,0],[1.5,2]],
      ], 60000);
    }
  },
  {
    name: 'Piano Flow',
    bpm: 140,
    icon: '🎹',
    duration: 60000,
    get notes() {
      return generateBeatmap(140, [
        [[0,0],[0.33,1],[0.66,2],[1,3]],
        [[0,3],[0.33,2],[0.66,1],[1,0]],
        [[0,0],[0.5,2],[0.75,1],[1,3],[1.5,0]],
        [[0,1],[0.25,3],[0.5,0],[0.75,2],[1,1],[1.5,3]],
        [[0,2],[0.5,0],[1,3],[1.25,1],[1.5,2]],
      ], 60000);
    }
  },
  {
    name: 'Drum Frenzy',
    bpm: 180,
    icon: '🥁',
    duration: 60000,
    get notes() {
      return generateBeatmap(180, [
        [[0,0],[0.25,1],[0.5,2],[0.75,3],[1,0],[1.25,2],[1.5,1],[1.75,3]],
        [[0,3],[0.25,0],[0.5,1],[0.75,2],[1,3],[1.25,1],[1.5,0],[1.75,2]],
        [[0,0],[0.25,2],[0.5,0],[0.75,3],[1,1],[1.25,3],[1.5,2],[1.75,0]],
        [[0,1],[0.5,3],[0.75,0],[1,2],[1.25,1],[1.5,3],[1.75,0]],
      ], 60000);
    }
  }
];

// ===== AUDIO ENGINE =====
// Tạo âm thanh bằng Web Audio API (không cần file nhạc)
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.startTime = 0;
    this.pauseTime = 0;
    this.running = false;
    this.metronomeInterval = null;
    this.bpm = 120;
    this.bgNodes = [];
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  get currentTime() {
    if (!this.running) return this.pauseTime;
    return (this.ctx.currentTime - this.startTime) * 1000;
  }

  start(bpm) {
    this.init();
    this.bpm = bpm;
    this.startTime = this.ctx.currentTime - this.pauseTime / 1000;
    this.running = true;
    this._startBackground(bpm);
  }

  pause() {
    this.pauseTime = this.currentTime;
    this.running = false;
    this._stopBackground();
  }

  resume() {
    this.startTime = this.ctx.currentTime - this.pauseTime / 1000;
    this.running = true;
    this._startBackground(this.bpm);
  }

  reset() {
    this.pauseTime = 0;
    this.running = false;
    this._stopBackground();
  }

  // Tạo âm thanh nền bằng oscillator
  _startBackground(bpm) {
    this._stopBackground();
    const beatMs = (60 / bpm) * 1000;
    let beat = 0;
    const schedule = () => {
      if (!this.running) return;
      const now = this.ctx.currentTime;
      // Bass drum on beat 1 & 3
      if (beat % 4 === 0 || beat % 4 === 2) {
        this._playDrum(now, 'kick');
      }
      // Snare on beat 2 & 4
      if (beat % 4 === 1 || beat % 4 === 3) {
        this._playDrum(now, 'snare');
      }
      // Hi-hat every half beat
      this._playDrum(now, 'hihat');
      this._playDrum(now + beatMs / 2 / 1000, 'hihat');
      beat++;
      this.metronomeInterval = setTimeout(schedule, beatMs);
    };
    schedule();
  }

  _stopBackground() {
    if (this.metronomeInterval) {
      clearTimeout(this.metronomeInterval);
      this.metronomeInterval = null;
    }
  }

  _playDrum(when, type) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    if (type === 'kick') {
      osc.frequency.setValueAtTime(150, when);
      osc.frequency.exponentialRampToValueAtTime(0.01, when + 0.3);
      gain.gain.setValueAtTime(0.4, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.3);
      osc.start(when);
      osc.stop(when + 0.3);
    } else if (type === 'snare') {
      // Noise-like snare using sawtooth
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, when);
      gain.gain.setValueAtTime(0.15, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.1);
      osc.start(when);
      osc.stop(when + 0.1);
    } else if (type === 'hihat') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, when);
      gain.gain.setValueAtTime(0.05, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
      osc.start(when);
      osc.stop(when + 0.05);
    }
  }

  // Âm thanh khi nhấn phím đúng
  playHit(lane) {
    if (!this.ctx) return;
    const freqs = [261, 329, 392, 523]; // C4, E4, G4, C5
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqs[lane], this.ctx.currentTime);
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.15);
  }

  // Âm thanh miss
  playMiss() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.2);
  }
}

// ===== CANVAS RENDERER =====
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // Particle system
    this.particles = [];
    // Lane press effects
    this.lanePress = [0, 0, 0, 0]; // 0-1 glow intensity
  }

  resize() {
    // Giữ tỉ lệ 9:16 hoặc fill màn hình
    const maxH = window.innerHeight;
    const maxW = window.innerWidth;
    const ratio = 9 / 16;
    let w = Math.min(maxW, maxH * ratio);
    let h = w / ratio;
    if (h > maxH) { h = maxH; w = h * ratio; }
    this.canvas.width = Math.floor(w);
    this.canvas.height = Math.floor(h);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.W = this.canvas.width;
    this.H = this.canvas.height;
    this.laneW = this.W / LANES;
    this.hitY = this.H * 0.82;   // Y vị trí hit zone
    this.noteH = 28;
    this.noteSpeed = this.H / 1.8; // pixels per second
  }

  // Tính Y của note dựa vào thời gian
  noteY(noteTime, currentTime) {
    const timeToHit = (noteTime - currentTime) / 1000; // seconds
    return this.hitY - timeToHit * this.noteSpeed;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.W, this.H);
  }

  drawBackground() {
    const g = this.ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, '#050510');
    g.addColorStop(1, '#0a0a1a');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, 0, this.W, this.H);

    // Lane dividers
    for (let i = 1; i < LANES; i++) {
      this.ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.moveTo(i * this.laneW, 0);
      this.ctx.lineTo(i * this.laneW, this.H);
      this.ctx.stroke();
    }

    // Lane glow when pressed
    for (let i = 0; i < LANES; i++) {
      if (this.lanePress[i] > 0) {
        const g2 = this.ctx.createLinearGradient(0, this.hitY - 100, 0, this.H);
        g2.addColorStop(0, `${LANE_COLORS[i]}00`);
        g2.addColorStop(1, `${LANE_COLORS[i]}${Math.floor(this.lanePress[i] * 40).toString(16).padStart(2,'0')}`);
        this.ctx.fillStyle = g2;
        this.ctx.fillRect(i * this.laneW, this.hitY - 100, this.laneW, this.H - this.hitY + 100);
        this.lanePress[i] = Math.max(0, this.lanePress[i] - 0.08);
      }
    }
  }

  drawHitZone() {
    // Hit line
    this.ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(0, this.hitY);
    this.ctx.lineTo(this.W, this.hitY);
    this.ctx.stroke();

    // Hit buttons per lane
    for (let i = 0; i < LANES; i++) {
      const x = i * this.laneW + this.laneW / 2;
      const r = this.laneW * 0.3;
      const pressed = this.lanePress[i] > 0.5;

      // Outer ring
      this.ctx.strokeStyle = pressed ? LANE_COLORS[i] : LANE_COLORS_DIM[i];
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(x, this.hitY, r, 0, Math.PI * 2);
      this.ctx.stroke();

      // Inner fill
      this.ctx.fillStyle = pressed
        ? LANE_COLORS[i] + '66'
        : LANE_COLORS_DIM[i] + '33';
      this.ctx.beginPath();
      this.ctx.arc(x, this.hitY, r - 3, 0, Math.PI * 2);
      this.ctx.fill();

      // Key label
      this.ctx.fillStyle = pressed ? '#fff' : '#666';
      this.ctx.font = `bold ${this.laneW * 0.2}px Arial`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(LANE_KEYS[i].toUpperCase(), x, this.hitY);
    }
  }

  drawNote(note, currentTime) {
    const y = this.noteY(note.time, currentTime);
    if (y < -this.noteH || y > this.H + this.noteH) return;

    const x = note.lane * this.laneW;
    const pad = 6;
    const r = 10;
    const color = LANE_COLORS[note.lane];

    // Shadow glow
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = 15;

    // Note body
    this.ctx.fillStyle = color;
    this._roundRect(x + pad, y - this.noteH / 2, this.laneW - pad * 2, this.noteH, r);
    this.ctx.fill();

    // Highlight
    this.ctx.fillStyle = 'rgba(255,255,255,0.3)';
    this._roundRect(x + pad + 4, y - this.noteH / 2 + 4, this.laneW - pad * 2 - 8, 6, 3);
    this.ctx.fill();

    this.ctx.shadowBlur = 0;
  }

  _roundRect(x, y, w, h, r) {
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.lineTo(x + w - r, y);
    this.ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    this.ctx.lineTo(x + w, y + h - r);
    this.ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.ctx.lineTo(x + r, y + h);
    this.ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    this.ctx.lineTo(x, y + r);
    this.ctx.quadraticCurveTo(x, y, x + r, y);
    this.ctx.closePath();
  }

  // Hiệu ứng particles khi hit
  spawnParticles(lane, judgment) {
    const x = lane * this.laneW + this.laneW / 2;
    const y = this.hitY;
    const color = judgment.color;
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
      const speed = 80 + Math.random() * 120;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        color,
        life: 1.0,
        size: 4 + Math.random() * 4,
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt; // gravity
      p.life -= dt * 2;
    }
    this.particles = this.particles.filter(p => p.life > 0);
  }

  drawParticles() {
    for (const p of this.particles) {
      this.ctx.globalAlpha = p.life;
      this.ctx.fillStyle = p.color;
      this.ctx.shadowColor = p.color;
      this.ctx.shadowBlur = 8;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
    this.ctx.shadowBlur = 0;
  }

  // Progress bar
  drawProgress(progress) {
    const barH = 4;
    this.ctx.fillStyle = 'rgba(255,255,255,0.1)';
    this.ctx.fillRect(0, this.H - barH, this.W, barH);
    const g = this.ctx.createLinearGradient(0, 0, this.W, 0);
    g.addColorStop(0, '#c44dff');
    g.addColorStop(1, '#4d9fff');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, this.H - barH, this.W * progress, barH);
  }

  pressLane(lane) {
    this.lanePress[lane] = 1.0;
  }
}

// ===== GAME STATE MANAGER =====
class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.renderer = new Renderer(this.canvas);
    this.audio = new AudioEngine();

    this.state = 'menu'; // menu | playing | paused | result
    this.selectedSong = 0;
    this.notes = [];
    this.noteIndex = 0; // next note to check

    // Stats
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.totalNotes = 0;

    // Judgment display
    this.judgmentText = '';
    this.judgmentColor = '#fff';
    this.judgmentTimer = 0;

    // Animation
    this.lastTime = 0;
    this.animId = null;

    this._bindUI();
    this._bindKeys();
  }

  _bindUI() {
    // Song selection
    document.querySelectorAll('.song-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.song-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        this.selectedSong = parseInt(card.dataset.song);
      });
    });

    document.getElementById('btn-start').addEventListener('click', () => this.startGame());
    document.getElementById('btn-pause').addEventListener('click', () => this.pauseGame());
    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-restart').addEventListener('click', () => this.startGame());
    document.getElementById('btn-menu-from-pause').addEventListener('click', () => this.goMenu());
    document.getElementById('btn-play-again').addEventListener('click', () => this.startGame());
    document.getElementById('btn-menu-from-result').addEventListener('click', () => this.goMenu());
  }

  _bindKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (this.state === 'playing') {
        const laneIdx = LANE_KEYS.indexOf(key);
        if (laneIdx !== -1) {
          this._handleInput(laneIdx);
        }
        if (key === 'escape' || key === 'p') {
          this.pauseGame();
        }
      } else if (this.state === 'paused') {
        if (key === 'escape' || key === 'p') {
          this.resumeGame();
        }
      }
    });
  }

  startGame() {
    const song = SONGS[this.selectedSong];
    this.notes = song.notes.map(n => ({ ...n, hit: false, missed: false }));
    this.totalNotes = this.notes.length;
    this.noteIndex = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.judgmentText = '';
    this.judgmentTimer = 0;
    this.renderer.particles = [];

    document.getElementById('song-title-hud').textContent = song.icon + ' ' + song.name;
    this._updateHUD();

    this.audio.reset();
    this.audio.start(song.bpm);

    this._showScreen('game');
    this.state = 'playing';

    if (this.animId) cancelAnimationFrame(this.animId);
    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.pause();
    this._showScreen('pause');
    if (this.animId) cancelAnimationFrame(this.animId);
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.audio.resume();
    this._showScreen('game');
    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  goMenu() {
    this.state = 'menu';
    this.audio.reset();
    if (this.animId) cancelAnimationFrame(this.animId);
    this._showScreen('menu');
  }

  _showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + name).classList.add('active');
  }

  _handleInput(lane) {
    this.renderer.pressLane(lane);
    const currentTime = this.audio.currentTime;

    // Tìm note gần nhất trong lane này chưa được hit
    let bestNote = null;
    let bestDiff = Infinity;

    for (let i = Math.max(0, this.noteIndex - 5); i < this.notes.length; i++) {
      const note = this.notes[i];
      if (note.lane !== lane || note.hit || note.missed) continue;
      const diff = Math.abs(note.time - currentTime);
      if (diff < bestDiff && diff <= JUDGMENT.MISS.window) {
        bestDiff = diff;
        bestNote = note;
      }
      // Nếu note còn quá xa trong tương lai, dừng tìm
      if (note.time - currentTime > JUDGMENT.MISS.window * 2) break;
    }

    if (bestNote) {
      bestNote.hit = true;
      const diff = Math.abs(bestNote.time - currentTime);
      let judgment;
      if (diff <= JUDGMENT.PERFECT.window) judgment = JUDGMENT.PERFECT;
      else if (diff <= JUDGMENT.GREAT.window) judgment = JUDGMENT.GREAT;
      else judgment = JUDGMENT.GOOD;

      this._applyJudgment(judgment, lane);
    } else {
      // Nhấn sai (không có note)
      // Không penalize, chỉ visual
    }
  }

  _applyJudgment(judgment, lane) {
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.score += judgment.score * (1 + Math.floor(this.combo / 10) * 0.1);
    this.counts[judgment.name]++;

    this.judgmentText = judgment.name;
    this.judgmentColor = judgment.color;
    this.judgmentTimer = 0.6;

    this.renderer.spawnParticles(lane, judgment);
    this.audio.playHit(lane);
    this._updateHUD();
  }

  _checkMissedNotes() {
    const currentTime = this.audio.currentTime;
    while (this.noteIndex < this.notes.length) {
      const note = this.notes[this.noteIndex];
      if (note.hit || note.missed) {
        this.noteIndex++;
        continue;
      }
      // Note đã qua window
      if (currentTime - note.time > JUDGMENT.MISS.window) {
        note.missed = true;
        this.combo = 0;
        this.counts.MISS++;
        this.judgmentText = 'MISS';
        this.judgmentColor = JUDGMENT.MISS.color;
        this.judgmentTimer = 0.5;
        this.audio.playMiss();
        this._updateHUD();
        this.noteIndex++;
      } else {
        break;
      }
    }
  }

  _updateHUD() {
    document.getElementById('score-display').textContent = Math.floor(this.score).toLocaleString();

    // Accuracy
    const total = this.counts.PERFECT + this.counts.GREAT + this.counts.GOOD + this.counts.MISS;
    let acc = 100;
    if (total > 0) {
      const weighted = this.counts.PERFECT * 1.0 + this.counts.GREAT * 0.8 + this.counts.GOOD * 0.5;
      acc = (weighted / total) * 100;
    }
    document.getElementById('accuracy-display').textContent = acc.toFixed(1) + '%';

    // Combo
    const comboEl = document.getElementById('combo-display');
    if (this.combo >= 4) {
      comboEl.classList.remove('combo-hidden');
      document.getElementById('combo-number').textContent = this.combo;
    } else {
      comboEl.classList.add('combo-hidden');
    }
  }

  _checkSongEnd() {
    const song = SONGS[this.selectedSong];
    if (this.audio.currentTime >= song.duration) {
      this._showResult();
    }
    // Also end if all notes processed
    const allDone = this.notes.every(n => n.hit || n.missed);
    if (allDone && this.notes.length > 0 && this.audio.currentTime > 2000) {
      setTimeout(() => this._showResult(), 1000);
    }
  }

  _showResult() {
    if (this.state !== 'playing') return;
    this.state = 'result';
    this.audio.reset();
    if (this.animId) cancelAnimationFrame(this.animId);

    const total = this.counts.PERFECT + this.counts.GREAT + this.counts.GOOD + this.counts.MISS;
    const weighted = this.counts.PERFECT * 1.0 + this.counts.GREAT * 0.8 + this.counts.GOOD * 0.5;
    const acc = total > 0 ? (weighted / total) * 100 : 0;

    let grade = 'D';
    if (acc >= 95) grade = 'S';
    else if (acc >= 85) grade = 'A';
    else if (acc >= 70) grade = 'B';
    else if (acc >= 50) grade = 'C';

    document.getElementById('result-grade').textContent = grade;
    document.getElementById('result-grade').className = 'grade ' + grade;
    document.getElementById('result-score').textContent = Math.floor(this.score).toLocaleString();
    document.getElementById('result-accuracy').textContent = acc.toFixed(2) + '%';
    document.getElementById('result-combo').textContent = this.maxCombo;
    document.getElementById('result-perfect').textContent = this.counts.PERFECT;
    document.getElementById('result-great').textContent = this.counts.GREAT;
    document.getElementById('result-good').textContent = this.counts.GOOD;
    document.getElementById('result-miss').textContent = this.counts.MISS;

    this._showScreen('result');
  }

  _loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    const currentTime = this.audio.currentTime;
    const song = SONGS[this.selectedSong];

    // Check missed notes
    this._checkMissedNotes();
    this._checkSongEnd();

    // Update judgment timer
    if (this.judgmentTimer > 0) {
      this.judgmentTimer -= dt;
    }

    // Update particles
    this.renderer.updateParticles(dt);

    // ---- RENDER ----
    this.renderer.clear();
    this.renderer.drawBackground();

    // Draw notes (only visible ones)
    for (const note of this.notes) {
      if (note.hit || note.missed) continue;
      const y = this.renderer.noteY(note.time, currentTime);
      if (y > -50 && y < this.renderer.H + 50) {
        this.renderer.drawNote(note, currentTime);
      }
    }

    this.renderer.drawHitZone();
    this.renderer.drawParticles();
    this.renderer.drawProgress(Math.min(currentTime / song.duration, 1));

    // Judgment text on canvas
    if (this.judgmentTimer > 0) {
      const alpha = Math.min(1, this.judgmentTimer * 3);
      const scale = 1 + (0.6 - this.judgmentTimer) * 0.3;
      const jEl = document.getElementById('judgment-display');
      jEl.textContent = this.judgmentText;
      jEl.style.color = this.judgmentColor;
      jEl.style.opacity = alpha;
      jEl.style.transform = `translateX(-50%) scale(${scale})`;
    } else {
      document.getElementById('judgment-display').style.opacity = 0;
    }

    this.animId = requestAnimationFrame((t) => this._loop(t));
  }
}

// ===== BOOT =====
window.addEventListener('DOMContentLoaded', () => {
  window.game = new Game();
});
