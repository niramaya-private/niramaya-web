// Runs on the audio thread. Takes the microphone at whatever rate the device uses, averages it down to 16 kHz mono and
// posts 100 ms blocks of 16 bit samples to the page, plus the block's loudness (RMS) so the meter needs no second analyser.
class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.acc = 0; this.n = 0; this.pos = 0;
    this.out = new Int16Array(1600); this.o = 0; this.sq = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.acc += ch[i]; this.n++; this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.acc / this.n));
        this.acc = 0; this.n = 0;
        this.out[this.o++] = v < 0 ? v * 32768 : v * 32767;
        this.sq += v * v;
        if (this.o === this.out.length) {
          this.port.postMessage({ pcm: this.out, rms: Math.sqrt(this.sq / this.o) }, [this.out.buffer]);
          this.out = new Int16Array(1600); this.o = 0; this.sq = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("pcm-capture", PcmCapture);
