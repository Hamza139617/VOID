'use strict';

// Loaded only when a local recognition session is requested.
let runtimeDownload;
function loadSpeechRuntime() {
  if (!runtimeDownload) {
    runtimeDownload = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/speech/vosk.js';
      script.onload = () => resolve(window.Vosk);
      script.onerror = () => {
        runtimeDownload = null;
        script.remove();
        reject(new Error('Could not load the local recognition library.'));
      };
      document.head.append(script);
    });
  }
  return runtimeDownload;
}

class LocalRecognition {
  async start(onWords, onReady, onError) {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio || !navigator.mediaDevices?.getUserMedia || !window.WebAssembly || !window.AudioWorkletNode) {
        throw new Error('Local transcription requires microphone access, Web Audio, and WebAssembly in a modern browser.');
      }
      this.context = new Audio();
      await this.context.resume();
      if (this.closed) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true}
      });
      if (this.closed) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = () => onError('Microphone disconnected. Reconnect it and try again.');
      const [runtime] = await Promise.all([
        loadSpeechRuntime(), this.context.audioWorklet.addModule('scripts/microphone-worklet.js')
      ]);
      if (this.closed) return;
      const url = new URL('assets/speech/en-us.tar.gz', document.baseURI).href;
      const model = this.model = new runtime.Model(url, -2);
      model.on('error', () => onError('Could not run the local English model. Reload VOID and try again.'));
      model.on('load', ({result}) => {
        if (this.closed) return;
        if (!result) return onError('Could not load the local English model. Check that the speech assets are being served.');
        try {
          const rate = this.context.sampleRate;
          const decoder = new model.KaldiRecognizer(rate);
          decoder.on('result', message => onWords(message.result.text, true));
          decoder.on('partialresult', message => onWords(message.result.partial, false));
          decoder.on('error', () => onError('Local speech decoding failed. Enable the microphone to retry.'));
          this.processor = new AudioWorkletNode(this.context, 'void-microphone', {
            channelCount: 1, channelCountMode: 'explicit'
          });
          this.processor.port.onmessage = ({data}) => {
            if (!this.closed) decoder.acceptWaveformFloat(data, rate);
          };
          this.source = this.context.createMediaStreamSource(stream);
          this.source.connect(this.processor);
          // The worklet writes no output samples, so this connection is silent.
          this.processor.connect(this.context.destination);
          onReady();
        } catch (error) { onError(error.message); }
      });
    } catch (error) {
      if (!this.closed) onError(error.name === 'NotAllowedError'
        ? 'Allow microphone access in your browser and try again.' : error.message);
    }
  }

  abort() {
    this.closed = true;
    this.stream?.getTracks().forEach(track => track.stop());
    this.source?.disconnect();
    this.processor?.disconnect();
    this.processor?.port.close();
    this.model?.terminate();
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
  }
}
