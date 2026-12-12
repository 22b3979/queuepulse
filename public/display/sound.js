// Notification sound and voice announcement, using only browser APIs:
// Web Audio for a two-tone chime (no audio files to ship) and the Speech
// Synthesis API for "Token number 7, Ravi Kumar..." in English, then Hindi
// when the device has a Hindi voice.
//
// Browsers block sound until the user interacts with the page once, which is
// why the display starts with a "Start display" button (see index.js).
let audio = null;
let enabled = localStorage.getItem("qp-sound") !== "off";

export const isSoundOn = () => enabled;

export function setSound(on) {
  enabled = on;
  localStorage.setItem("qp-sound", on ? "on" : "off");
}

export function unlockAudio() {
  audio ??= new AudioContext();
  audio.resume();
  window.speechSynthesis?.getVoices(); // loads the voice list early
}

function tone(frequency, startAt, duration) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(0.35, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(startAt);
  osc.stop(startAt + duration);
}

function chime() {
  const t = audio.currentTime;
  tone(880, t, 0.45);        // "ding"
  tone(659.25, t + 0.4, 0.7); // "dong"
}

function say(text, lang) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.9;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(lang.slice(0, 2)));
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
  return Boolean(voice);
}

export function announce({ token, name }) {
  if (!enabled || !audio) return;
  chime();
  if (!("speechSynthesis" in window)) return;
  setTimeout(() => {
    speechSynthesis.cancel();
    say(`Token number ${token}. ${name}, please proceed to the doctor.`, "en-IN");
    const hasHindi = speechSynthesis.getVoices().some((v) => v.lang.startsWith("hi"));
    if (hasHindi) say(`टोकन नंबर ${token}. ${name}, कृपया डॉक्टर के पास जाइए।`, "hi-IN");
  }, 1100);
}
