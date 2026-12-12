// DOM actions for the display, wired by dom-primitive-bindings.
import { unlockAudio, isSoundOn, setSound } from "./sound.js";

export function paintSoundButton() {
  const button = document.getElementById("sound-toggle");
  button.textContent = isSoundOn() ? "🔊 Sound on" : "🔇 Sound off";
  button.setAttribute("aria-pressed", String(isSoundOn()));
}

export const actions = {
  // The click is the user gesture browsers require before audio may play.
  startDisplay: () => {
    unlockAudio();
    document.getElementById("start-overlay").classList.add("qp-hidden");
  },

  toggleSound: () => {
    unlockAudio();
    setSound(!isSoundOn());
    paintSoundButton();
  },

  toggleFullscreen: () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }
};

export default actions;
