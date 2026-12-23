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
      console.log(command);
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
      console.info('[VOID] Recognition ready. Say “VOID”, then your command.');
    };
    current.onspeechstart = () => {
      if (session === current) console.info('[VOID] Speech detected.');
    };
    current.onresult = event => {
      if (session !== current) return;
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.isFinal && !awaitingCommand && !wakeWord.test(result[0].transcript.trim())) {
          console.info('[VOID] Speech recognized. Say “VOID” at the start to enter a command.');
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
    display(false);
    microphone.setAttribute('aria-pressed', 'true');
    start();
  });
  window.addEventListener('pagehide', () => disable());
})();
