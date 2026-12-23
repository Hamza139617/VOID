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
    const previous = session;
    session = null;
    previous?.abort();
    resetCommand();
    display(false, message);
    microphone.setAttribute('aria-pressed', 'false');
    microphone.textContent = 'Enable microphone';
    microphone.title = 'Enable speech recognition, then say VOID';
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
    const current = new Recognition();
    session = current;
    current.lang = 'en-US';
    current.continuous = true;
    current.interimResults = true;
    current.onresult = event => {
      if (session !== current) return;
      for (let index = event.resultIndex; index < event.results.length; index++) {
        accept(event.results[index]);
      }
    };
    current.onend = () => {
      if (session !== current) return;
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
    if (!Recognition) return display(false, 'Speech recognition is unavailable in this browser.');
    enabled = true;
    display(false);
    microphone.setAttribute('aria-pressed', 'true');
    microphone.textContent = 'Disable microphone';
    microphone.title = 'Listening for the wake word VOID. Select to stop.';
    start();
  });
  window.addEventListener('pagehide', () => disable());
})();
