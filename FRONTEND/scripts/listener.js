'use strict';

(() => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let useLocal = !Recognition || /Firefox\/|FxiOS\//i.test(navigator.userAgent);
  const microphone = document.querySelector('#microphone');
  const orb = document.querySelector('#orb');
  const status = document.querySelector('#status');
  const wakeWord = /^void\b[\s,.:!?—–-]*/i;
  let enabled = false;
  let session = null;
  let awaitingCommand = false;
  let timeout;
  let restart;
  let startupTimer;
  let feedbackTimer;
  let heardSound = false;
  let receivedWords = false;

  function explainSilence() {
    if (!enabled || receivedWords) return;
    if (heardSound) return offerLocal();
    feedbackTimer = undefined;
    console.warn('[VOID] No sound reported. Check the selected microphone in your browser.');
  }

  function display(listening, message = '') {
    orb.dataset.phase = listening ? 'listening' : 'idle';
    status.textContent = listening ? 'Listening' : message;
  }

  function resetCommand() {
    clearTimeout(timeout);
    awaitingCommand = false;
    display(false);
  }

  function disable(message = '') {
    enabled = false;
    clearTimeout(restart);
    clearTimeout(startupTimer);
    clearTimeout(feedbackTimer);
    feedbackTimer = undefined;
    const previous = session;
    session = null;
    if (previous) {
      previous.onend = previous.onerror = null;
      previous.abort();
    }
    resetCommand();
    display(false, message);
    microphone.setAttribute('aria-pressed', 'false');
    microphone.textContent = 'Enable microphone';
    microphone.title = 'Enable speech recognition, then say VOID';
    if (message) console.warn('[VOID]', message);
  }

  let lastDraft = '';
  function accept(text, final) {
    const transcript = text?.trim();
    if (!transcript) return;
    receivedWords = true;
    clearTimeout(feedbackTimer);
    if (final) {
      console.log('[VOID] You said:', transcript);
      lastDraft = '';
    } else if (transcript !== lastDraft) {
      console.info('[VOID] Hearing:', transcript);
      lastDraft = transcript;
    }
    const hasWakeWord = wakeWord.test(transcript);
    if (!awaitingCommand && !hasWakeWord) {
      display(false);
      return;
    }
    display(true);
    clearTimeout(timeout);
    timeout = setTimeout(resetCommand, 10000);
    // Interim text may be revised. Only a final result can produce a command.
    if (!final) return;
    const command = transcript.replace(wakeWord, '').trim();
    if (command) {
      console.log('[VOID] Command:', command);
      resetCommand();
    } else {
      awaitingCommand = true;
    }
  }

  function offerLocal() {
    useLocal = true;
    disable('Browser transcription is unavailable. Select Enable microphone to use local English recognition.');
  }

  function ready(engine) {
    clearTimeout(startupTimer);
    microphone.textContent = 'Mic on · Say “VOID”';
    microphone.title = 'Disable microphone';
    console.info('[VOID] Recognition ready (' + engine + '). Say “VOID” to start a command.');
  }

  function start() {
    if (!enabled || session) return;
    lastDraft = '';
    if (useLocal) {
      const local = session = new LocalRecognition();
      microphone.textContent = 'Loading local recognizer…';
      microphone.title = 'Select to cancel';
      startupTimer = setTimeout(() => disable('Local recognition timed out. Check microphone permission and retry.'), 120000);
      local.start(
        (text, final) => { if (session === local) accept(text, final); },
        () => { if (session === local) ready('local English'); },
        message => { if (session === local) disable(message); }
      );
      return;
    }
    let current;
    try {
      current = new Recognition();
    } catch {
      offerLocal();
      return;
    }
    session = current;
    current.lang = 'en-US';
    current.continuous = true;
    current.interimResults = true;
    microphone.textContent = 'Starting microphone…';
    microphone.title = 'Allow microphone access in your browser. Select to cancel.';
    startupTimer = setTimeout(() => {
      if (session === current) offerLocal();
    }, 20000);
    current.onstart = () => {
      if (session !== current) return;
      ready('browser');
      // Some implementations start successfully but never deliver a result.
      if (!receivedWords && feedbackTimer === undefined) {
        feedbackTimer = setTimeout(explainSilence, 10000);
      }
    };
    current.onsoundstart = () => {
      if (session !== current) return;
      heardSound = true;
      if (!receivedWords && feedbackTimer === undefined) feedbackTimer = setTimeout(explainSilence, 10000);
      console.info('[VOID] Sound detected.');
    };
    current.onspeechstart = () => {
      if (session !== current) return;
      heardSound = true;
      console.info('[VOID] Speech detected.');
    };
    current.onnomatch = () => {
      if (session === current) console.warn('[VOID] No words matched. Try a short English phrase.');
    };
    current.onresult = event => {
      if (session !== current) return;
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        accept(result[0]?.transcript, result.isFinal);
      }
    };
    current.onend = () => {
      if (session !== current) return;
      clearTimeout(startupTimer);
      session = null;
      if (!awaitingCommand) resetCommand();
      restart = setTimeout(start, 400);
    };
    current.onerror = ({error}) => {
      if (session !== current || error === 'no-speech') return;
      if (['network', 'language-not-supported', 'service-not-allowed'].includes(error)) return offerLocal();
      const messages = {
        'not-allowed': 'Allow microphone access in your browser, then try again.',
        'audio-capture': 'Check your microphone, then try again.'
      };
      disable(messages[error] || 'Recognition stopped. Enable the microphone to try again.');
    };
    try {
      current.start();
    } catch {
      disable('Recognition could not start. Check microphone permissions and try again.');
    }
  }

  microphone.addEventListener('click', () => {
    if (enabled) return disable();
    if (!window.isSecureContext) return disable('Open VOID on localhost or HTTPS to use the microphone.');
    enabled = true;
    heardSound = false;
    receivedWords = false;
    display(false);
    microphone.setAttribute('aria-pressed', 'true');
    start();
  });
  window.addEventListener('pagehide', () => disable());
})();
