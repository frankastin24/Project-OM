
// 2. Sampler class
class Sampler {
  constructor(context) {
    this.context = context;
    this.samples = {};      // map: key/note -> AudioBuffer
    this.gainNode = context.createGain();
    this.gainNode.connect(context.destination);
  }

  // Load a sample and assign to a key
  async loadSample(key, url) {
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await this.context.decodeAudioData(arrayBuffer);
    this.samples[key] = audioBuffer;
  }

  // Play a sample assigned to a key
  play(key, { velocity = 1, pitch = 1 } = {}) {
    const buffer = this.samples[key];
    if (!buffer) return;

    const source = this.context.createBufferSource();
    source.buffer = buffer;

    // Optional pitch shifting
    source.playbackRate.value = pitch;

    // Simple gain envelope
    const gain = this.context.createGain();
    gain.gain.value = velocity;

    source.connect(gain).connect(this.gainNode);
    source.start();
  }
}

export { Sampler };