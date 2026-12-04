// @module: descstudio.features.tts.localSpeech
// @purpose: Safe local browser Web Speech API synthesis preview for Audio Description cues (synthetic speech only).
// @depends-on: none
// @exports: isSpeechSupported, stopSpeech, speakCue

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeech(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakCue(text: string): { ok: boolean; reason: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, reason: "Enter description text before previewing speech." };
  }
  if (!isSpeechSupported()) {
    return {
      ok: false,
      reason:
        "Browser SpeechSynthesis is unavailable here; cue text and timing remain ready for Piper or local TTS."
    };
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
  return { ok: true, reason: "Playing local synthetic browser speech preview." };
}
