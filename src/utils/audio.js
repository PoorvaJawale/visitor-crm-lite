const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const playTone = (freq, type, duration, vol) => {
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime);

  gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start();
  oscillator.stop(audioCtx.currentTime + duration);
};

export const playHomeownerAlert = (visitorName = '') => {
  // Pleasant two-tone chime (Ding-Dong / Ting)
  try {
    playTone(523.25, 'sine', 0.5, 0.5); // C5
    setTimeout(() => playTone(659.25, 'sine', 0.6, 0.5), 180); // E5 (Ting sound!)

    // Dynamic voice warning for resident
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel(); // Clear any ongoing speech
      const text = visitorName 
        ? `You have a new visitor, ${visitorName}, waiting at the gate.` 
        : `You have a new visitor waiting at the gate.`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.05; // Slightly higher, pleasant pitch
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  } catch(e) { console.error("Audio playback prevented:", e); }
};

export const playGatekeeperAlert = (status, visitorName = '', flatNumber = '') => {
  try {
    if (status === 'approve') {
      // High positive double beep
      playTone(880, 'sine', 0.1, 0.3); // A5
      setTimeout(() => playTone(1046.50, 'sine', 0.3, 0.3), 150); // C6

      // Voice notification for guard
      if ('speechSynthesis' in window && visitorName) {
        window.speechSynthesis.cancel();
        const text = `Visitor ${visitorName} has been approved by flat ${flatNumber}.`;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.volume = 1.0;
        window.speechSynthesis.speak(utterance);
      }
    } else {
      // Low error buzz
      playTone(300, 'sawtooth', 0.5, 0.3);

      // Voice notification for guard
      if ('speechSynthesis' in window && visitorName) {
        window.speechSynthesis.cancel();
        const text = `Visitor ${visitorName} has been rejected by flat ${flatNumber}.`;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.volume = 1.0;
        window.speechSynthesis.speak(utterance);
      }
    }
  } catch(e) { console.error("Audio playback prevented:", e); }
};

export const playOverstayAlarm = () => {
  try {
    // Repeated annoying beeps
    for(let i=0; i<3; i++) {
      setTimeout(() => playTone(800, 'square', 0.2, 0.4), i * 300);
    }
  } catch(e) { console.error("Audio playback prevented:", e); }
};

export const playPanicAlarm = (flatNumber = '') => {
  try {
    // Loud siren alternating high/low
    for(let i=0; i<4; i++) {
      setTimeout(() => playTone(880, 'square', 0.2, 0.8), i * 400); // High
      setTimeout(() => playTone(440, 'square', 0.2, 0.8), (i * 400) + 200); // Low
    }

    // Dynamic emergency voice broadcast using Web Speech API
    if ('speechSynthesis' in window && flatNumber) {
      window.speechSynthesis.cancel(); // Clear any ongoing speech
      const text = `Emergency! S.O.S. alert triggered from flat ${flatNumber}! Please assist immediately!`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95; // Slightly slower for clear emergency instructions
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  } catch(e) { console.error("Audio playback prevented:", e); }
};
