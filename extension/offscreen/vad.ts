/**
 * VADProcessor / AudioStreamProcessor
 *
 * Real-time 16kHz Linear PCM16 Audio Streamer using AudioWorkletNode.
 * Streams continuous audio frames directly to Deepgram for sub-second recognition.
 */
const WORKLET_PROCESSOR_CODE = `
class WingmanAudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // 2048 samples @ 16kHz = 128ms chunks
    this.buffer = new Int16Array(2048);
    this.bufferIdx = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channelData = input[0];

    for (let i = 0; i < channelData.length; i++) {
      const s = Math.max(-1, Math.min(1, channelData[i]));
      this.buffer[this.bufferIdx++] = s < 0 ? s * 0x8000 : s * 0x7fff;

      if (this.bufferIdx >= this.buffer.length) {
        const chunk = this.buffer.slice(0);
        this.port.postMessage(chunk.buffer, [chunk.buffer]);
        this.bufferIdx = 0;
      }
    }

    return true;
  }
}

registerProcessor('wingman-audio-processor', WingmanAudioProcessor);
`;

export class VADProcessor {
  private audioContext: AudioContext;
  private source: MediaStreamAudioSourceNode;
  private workletNode: AudioWorkletNode | null = null;
  private onAudioData: (data: Int16Array) => void;
  private blobUrl: string | null = null;

  constructor(stream: MediaStream, sampleRate: number, onAudioData: (data: Int16Array) => void) {
    this.onAudioData = onAudioData;
    this.audioContext = new AudioContext({ sampleRate });
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
    this.source = this.audioContext.createMediaStreamSource(stream);

    this.initWorklet();
  }

  private async initWorklet(): Promise<void> {
    try {
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      const blob = new Blob([WORKLET_PROCESSOR_CODE], { type: 'application/javascript' });
      this.blobUrl = URL.createObjectURL(blob);
      await this.audioContext.audioWorklet.addModule(this.blobUrl);

      this.workletNode = new AudioWorkletNode(this.audioContext, 'wingman-audio-processor');
      this.workletNode.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        const pcm16 = new Int16Array(e.data);
        this.onAudioData(pcm16);
      };

      this.source.connect(this.workletNode);
    } catch (err) {
      console.warn('[Wingman Audio] Worklet initialization error:', err);
    }
  }

  stop(): void {
    try {
      if (this.workletNode) {
        this.workletNode.disconnect();
        this.workletNode.port.onmessage = null;
        this.workletNode = null;
      }
      this.source.disconnect();
      if (this.blobUrl) {
        URL.revokeObjectURL(this.blobUrl);
        this.blobUrl = null;
      }
      if (this.audioContext.state !== 'closed') {
        this.audioContext.close();
      }
    } catch {
      // Ignore
    }
  }
}
