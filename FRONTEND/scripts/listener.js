'use strict';

(() => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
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
    const message = heardSound
      ? 'The browser detected sound but returned no words. Try a short English phrase. If this persists, check your speech service connection.'
      : 'The recognizer has reported no sound. Check the input meter under Windows Settings > System > Sound > Input, then check the microphone selected in your browser.';
    console.warn('[VOID]', message);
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

  function accept(result) {
    const transcript = result[0].transcript.trim();
    const hasWakeWord = wakeWord.test(transcript);
    if (!awaitingCommand && !hasWakeWord) {
      display(false);
      return;
    }
    display(true);
    clearTimeout(timeout);
    timeout = setTimeout(resetCommand, 10000);
    // Interim text may be revised. Only a final result can produce a command.
    if (!result.isFinal) return;
    const command = transcript.replace(wakeWord, '').trim();
    if (command) {
      console.log('[VOID] Command:', command);
      resetCommand();
    } else {
      awaitingCommand = true;
    }
  }

  function start() {
    if (!enabled || session) return;
    let current;
    try {
      current = new Recognition();
    } catch {
      disable('Speech recognition is unavailable. Try Chrome on localhost.');
      return;
    }
    session = current;
    current.lang = 'en-US';
    current.continuous = true;
    current.interimResults = true;
    let lastDraft = '';
    microphone.textContent = 'Starting microphone…';
    microphone.title = 'Allow microphone access in your browser. Select to cancel.';
    startupTimer = setTimeout(() => {
      if (session === current) disable('Recognition did not start. Check microphone access and try again.');
    }, 20000);
    current.onstart = () => {
      if (session !== current) return;
      clearTimeout(startupTimer);
      microphone.textContent = 'Mic on · Say “VOID”';
      microphone.title = 'Disable microphone';
      console.info('[VOID] Recognition ready. Recognized words will appear here. Say “VOID” to start a command.');
      // Some implementations start successfully but never deliver a result.
      if (!receivedWords && feedbackTimer === undefined) {
        feedbackTimer = setTimeout(explainSilence, 10000);
      }
    };
    current.onsoundstart = () => {
      if (session !== current) return;
      heardSound = true;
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
        const words = result[0]?.transcript.trim();
        if (!words) continue;
        receivedWords = true;
        clearTimeout(feedbackTimer);
        if (result.isFinal) {
          console.log('[VOID] You said:', words);
          lastDraft = '';
        } else if (words !== lastDraft) {
          console.info('[VOID] Hearing:', words);
          lastDraft = words;
        }
        accept(result);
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
      const messages = {
        'not-allowed': 'Allow microphone access in your browser, then try again.',
        'service-not-allowed': 'Speech recognition is blocked by your browser.',
        'audio-capture': 'Check your microphone, then try again.',
        network: 'The speech service is unavailable. Check your connection and try again.'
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
    if (!Recognition) return disable('Speech recognition is unavailable in this browser. Try Chrome.');
    enabled = true;
    heardSound = false;
    receivedWords = false;
    display(false);
    microphone.setAttribute('aria-pressed', 'true');
    start();
  });
  window.addEventListener('pagehide', () => disable());
})();
