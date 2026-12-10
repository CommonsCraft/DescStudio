// @module: descstudio.features.editor.videoSync
// @purpose: Inline <video> preview synchronization, media switcher, and frame-timecode formatting for DescStudio.
// @depends-on: descstudio.core.storage
// @exports: MediaSyncController, isVideoFile, formatTimecode, createMediaSyncController

import { formatSeconds } from "../../core/storage";

const VIDEO_EXT_RE = /\.(mp4|webm|mov|mkv|ogv|m4v)$/i;

export interface MediaSyncController {
  setSource: (url: string, videoMode: boolean) => void;
  seek: (sec: number, maxDur: number) => number;
  togglePlay: () => Promise<"played" | "paused" | "empty">;
  getCurrentTime: () => number;
  isVideoMode: () => boolean;
}

export function isVideoFile(file: { type?: string; name?: string }): boolean {
  if (typeof file.type === "string" && file.type.toLowerCase().startsWith("video/")) {
    return true;
  }
  return typeof file.name === "string" && VIDEO_EXT_RE.test(file.name.trim());
}

export function formatTimecode(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const hrs = Math.floor(safe / 3600);
  const rem = safe - hrs * 3600;
  return hrs > 0 ? `${String(hrs).padStart(2, "0")}:${formatSeconds(rem)}` : formatSeconds(rem);
}

export function createMediaSyncController(
  audioEl: HTMLAudioElement,
  videoEl: HTMLVideoElement,
  videoWrapEl: HTMLElement,
  timecodeEl: HTMLElement,
  onTimeSync: () => void
): MediaSyncController {
  let videoMode = false;

  const activeMedia = (): HTMLMediaElement => (videoMode ? videoEl : audioEl);

  const syncUi = (): void => {
    const t = activeMedia().currentTime || 0;
    timecodeEl.textContent = formatTimecode(t);
    onTimeSync();
  };

  audioEl.addEventListener("timeupdate", () => {
    if (!videoMode) syncUi();
  });
  audioEl.addEventListener("seeked", () => {
    if (!videoMode) syncUi();
  });
  videoEl.addEventListener("timeupdate", () => {
    if (videoMode) syncUi();
  });
  videoEl.addEventListener("seeked", () => {
    if (videoMode) syncUi();
  });

  return {
    setSource: (url: string, nextVideoMode: boolean) => {
      audioEl.pause();
      videoEl.pause();
      videoMode = nextVideoMode;
      if (videoMode) {
        audioEl.hidden = true;
        audioEl.removeAttribute("src");
        videoWrapEl.hidden = false;
        videoEl.src = url;
      } else {
        videoWrapEl.hidden = true;
        videoEl.removeAttribute("src");
        audioEl.hidden = false;
        audioEl.src = url;
      }
      timecodeEl.textContent = formatTimecode(0);
    },
    seek: (sec: number, maxDur: number) => {
      const clamped = Math.max(0, Math.min(Math.max(1, maxDur), sec));
      const el = activeMedia();
      if (Number.isFinite(el.duration) && el.duration > 0) {
        el.currentTime = Math.min(el.duration, clamped);
      } else {
        el.currentTime = clamped;
      }
      timecodeEl.textContent = formatTimecode(clamped);
      onTimeSync();
      return clamped;
    },
    togglePlay: async () => {
      const el = activeMedia();
      if (!el.src) return "empty";
      if (el.paused) {
        await el.play();
        return "played";
      }
      el.pause();
      return "paused";
    },
    getCurrentTime: () => activeMedia().currentTime || 0,
    isVideoMode: () => videoMode
  };
}
