import { supabase } from "@/integrations/supabase/client";

export class AudioRecorder {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;

  constructor(private onAudioData: (audioData: Float32Array) => void) {}

  async start() {
    console.log("AudioRecorder.start: requesting mic");
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: 24000,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.audioContext = new AudioContext({ sampleRate: 24000 });
    console.log("AudioContext sampleRate:", this.audioContext.sampleRate);
    this.source = this.audioContext.createMediaStreamSource(this.stream);
    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

    const resampleTo24k = (input: Float32Array, srcRate: number) => {
      if (srcRate === 24000) return input;
      const ratio = srcRate / 24000;
      const newLength = Math.floor(input.length / ratio);
      const output = new Float32Array(newLength);
      for (let i = 0; i < newLength; i++) {
        const srcIndex = i * ratio;
        const i0 = Math.floor(srcIndex);
        const i1 = Math.min(i0 + 1, input.length - 1);
        const t = srcIndex - i0;
        output[i] = input[i0] * (1 - t) + input[i1] * t; // linear interpolation
      }
      return output;
    };

    this.processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const out = resampleTo24k(new Float32Array(inputData), this.audioContext!.sampleRate);
      this.onAudioData(out);
    };

    this.source.connect(this.processor);
    this.processor.connect(this.audioContext.destination);
    console.log("AudioRecorder.start: ready");
  }

  stop() {
    this.source?.disconnect();
    this.processor?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.audioContext) this.audioContext.close();
    this.audioContext = null;
    this.source = null;
    this.processor = null;
  }
}

export class RealtimeChatRTC {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private audioEl: HTMLAudioElement;
  private recorder: AudioRecorder | null = null;

  constructor(private onEvent: (event: any) => void, audioEl?: HTMLAudioElement) {
    this.audioEl = audioEl ?? document.createElement("audio");
    this.audioEl.autoplay = true;
    this.audioEl.setAttribute("playsinline", "true");
  }

  private encodeAudio(float32Array: Float32Array): string {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const uint8Array = new Uint8Array(int16Array.buffer);
    let binary = "";
    const step = 0x8000;
    for (let i = 0; i < uint8Array.length; i += step) {
      const chunk = uint8Array.subarray(i, Math.min(i + step, uint8Array.length));
      binary += String.fromCharCode.apply(null, Array.from(chunk) as any);
    }
    return btoa(binary);
  }

  async init() {
    console.log("RealtimeChatRTC.init: requesting ephemeral token");
    const { data, error } = await supabase.functions.invoke("realtime-session", {
      body: {},
    });
    if (error) throw new Error(error.message || "Failed to get token");

    const EPHEMERAL_KEY = data?.client_secret?.value;
    if (!EPHEMERAL_KEY) throw new Error("No ephemeral key returned");

    console.log("RealtimeChatRTC.init: creating RTCPeerConnection");
    this.pc = new RTCPeerConnection();

    this.pc.ontrack = (e) => {
      console.log("RTC ontrack: remote audio stream set");
      this.audioEl.srcObject = e.streams[0];
      const playPromise = (this.audioEl as HTMLMediaElement).play?.();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.catch((err: any) => console.warn("Audio autoplay prevented:", err));
      }
    };

    this.dc = this.pc.createDataChannel("oai-events");
    this.dc.addEventListener("open", () => {
      console.log("RTC data channel open:", this.dc?.readyState);
    });
    this.dc.addEventListener("error", (e) => {
      console.error("RTC data channel error:", e);
    });
    this.dc.addEventListener("close", () => {
      console.log("RTC data channel closed");
    });
    this.dc.addEventListener("message", (e) => {
      try {
        const event = JSON.parse(e.data);
        console.log("Realtime event:", event?.type || event);
        // Detailed logging for transcription failures
        if (event?.type === "conversation.item.input_audio_transcription.failed") {
          console.error("Transcription failed:", event);
        }
        this.onEvent(event);
        if (event?.type === "session.created") {
          // Update session settings after created (optional if set server-side)
          const update = {
            type: "session.update",
            session: {
              modalities: ["text", "audio"],
              turn_detection: {
                type: "server_vad",
                threshold: 0.65,
                prefix_padding_ms: 300,
                silence_duration_ms: 2000,
              },
              temperature: 0.8,
              max_response_output_tokens: "inf",
            },
          } as const;
          this.dc?.send(JSON.stringify(update));
        }
      } catch (err) {
        console.warn("Non-JSON event or parse error:", err);
      }
    });

    const ms = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000,
      },
    });
    this.pc.addTrack(ms.getTracks()[0]);

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);

    console.log("RealtimeChatRTC.init: POST SDP to OpenAI");
    const baseUrl = "https://api.openai.com/v1/realtime";
    const model = "gpt-4o-realtime-preview-2024-12-17";
    const sdpResponse = await fetch(`${baseUrl}?model=${model}`, {
      method: "POST",
      body: offer.sdp,
      headers: {
        Authorization: `Bearer ${EPHEMERAL_KEY}`,
        "Content-Type": "application/sdp",
      },
    });

    if (!sdpResponse.ok) {
      const errText = await sdpResponse.text();
      console.error("RealtimeChatRTC.init: SDP exchange failed", sdpResponse.status, errText);
      throw new Error(`SDP exchange failed: ${sdpResponse.status} ${errText}`);
    }

    const answer = { type: "answer" as RTCSdpType, sdp: await sdpResponse.text() };
    await this.pc.setRemoteDescription(answer);
    console.log("RealtimeChatRTC.init: WebRTC established");

    // Use WebRTC microphone track only. Do NOT stream audio via data channel to avoid duplicate input.
    console.log("RealtimeChatRTC.init: using mic track via RTCPeerConnection; no DC audio streaming");
  }

  async sendText(text: string) {
    if (!this.dc || this.dc.readyState !== "open") throw new Error("Data channel not ready");
    const evt = {
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text }],
      },
    };
    this.dc.send(JSON.stringify(evt));
    // For server VAD, generally do not force response.create. Keeping here for text cases only.
    this.dc.send(JSON.stringify({ type: "response.create" }));
  }

  setOutputElement(el: HTMLAudioElement) {
    this.audioEl = el;
    this.audioEl.autoplay = true;
    this.audioEl.setAttribute("playsinline", "true");
  }

  disconnect() {
    this.recorder?.stop();
    this.dc?.close();
    this.pc?.close();
  }
}
