// Siri-style wave: real mic level while listening, animated while thinking or speaking
const wave = (() => {
  const c = document.getElementById('wave'), g = c.getContext('2d');
  let mode = null, stream, audio, analyser, data, level = 0, t = 0, frame, turn = 0;

  function release() {
    stream?.getTracks().forEach(x => x.stop());
    audio?.close();
    stream = audio = analyser = null;
  }

  async function listen(id) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({audio: true});
      if (id !== turn) return s.getTracks().forEach(x => x.stop()); // listening already ended
      stream = s;
      audio = new AudioContext();
      analyser = audio.createAnalyser();
      analyser.fftSize = 512;
      data = new Uint8Array(analyser.fftSize);
      audio.createMediaStreamSource(s).connect(analyser);
    } catch {} // no mic access: the wave still animates
  }

  function loudness() {
    if (mode === 'thinking') return .15;
    if (mode === 'listening' && analyser) {
      analyser.getByteTimeDomainData(data);
      const rms = Math.sqrt(data.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / data.length);
      return Math.min(1, .08 + rms * 5);
    }
    return .35 + .3 * Math.abs(Math.sin(t * 1.7) * Math.sin(t * .6)); // browser speech gives no audio data
  }

  function draw() {
    const w = c.width, h = c.height;
    level += (loudness() - level) * .2;
    t += .08;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    ['#ff3b6b', '#3bd5ff', '#8a5cff', '#3bffb0'].forEach((color, i) => {
      g.beginPath();
      g.moveTo(0, h / 2);
      for (const side of [-1, 1]) {
        for (let n = 0; n <= w; n += 6) {
          const x = side < 0 ? n : w - n;
          const edge = Math.sin(Math.PI * x / w) ** 3; // flat at both ends
          const y = Math.abs(Math.sin(x / (38 + i * 13) + t * (1 + i * .3) + i));
          g.lineTo(x, h / 2 + side * y * edge * level * h * .45);
        }
      }
      g.fillStyle = color + 'aa';
      g.fill();
    });
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#fff';
    g.fillRect(w * .1, h / 2 - 1, w * .8, 2);
    frame = requestAnimationFrame(draw);
  }

  return {
    set(next) {
      if (next === mode) return;
      mode = next;
      turn++;
      release();
      cancelAnimationFrame(frame);
      c.hidden = !mode;
      if (!mode) return;
      if (mode === 'listening') listen(turn);
      draw();
    }
  };
})();
