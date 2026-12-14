(function () {
  window.StageShot = window.StageShot || {};

  class DemoRecorder {
    constructor() {
      this.video = document.createElement('video');
      this.video.muted = true;
      this.video.playsInline = true;

      this.webcamVideo = document.createElement('video');
      this.webcamVideo.muted = true;
      this.webcamVideo.playsInline = true;

      this.stream = null;
      this.micStream = null;
      this.webcamStream = null;
      this.mediaRecorder = null;
      this.chunks = [];
      this.rafId = null;
      this.timerId = null;
      this.startTime = 0;
      this.isRecording = false;
      this.clickZoomEnabled = true;
      this.zoomLevel = 1.85;
      this.ripples = [];

      this.zoom = {
        scale: 1,
        targetScale: 1,
        x: 0.5,
        y: 0.5,
        targetX: 0.5,
        targetY: 0.5
      };
    }

    hasActiveStream() {
      return Boolean(this.stream && this.video.readyState >= 2);
    }

    hasActiveWebcam() {
      return Boolean(this.webcamStream && this.webcamVideo.readyState >= 2);
    }

    hasActiveMic() {
      return Boolean(this.micStream && this.micStream.getAudioTracks().some((t) => t.readyState === 'live'));
    }

    async pickScreen(onReady, onEnded) {
      this.stopScreenStream();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 60 } },
        audio: false
      });
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();

      const [track] = stream.getVideoTracks();
      if (track) {
        track.addEventListener('ended', () => {
          this.stopScreenStream();
          if (onEnded) onEnded();
        });
      }
      if (onReady) onReady(this.video);
      return this.video;
    }

    async toggleMic(enabled) {
      if (!enabled) {
        if (this.micStream) {
          this.micStream.getTracks().forEach((t) => t.stop());
          this.micStream = null;
        }
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.micStream = stream;
      return true;
    }

    async toggleWebcam(enabled) {
      if (!enabled) {
        if (this.webcamStream) {
          this.webcamStream.getTracks().forEach((t) => t.stop());
          this.webcamStream = null;
        }
        this.webcamVideo.srcObject = null;
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 320 } },
        audio: false
      });
      this.webcamStream = stream;
      this.webcamVideo.srcObject = stream;
      await this.webcamVideo.play();
      return true;
    }

    startLoop(renderTick) {
      this.stopLoop();
      const step = () => {
        // Smooth exponentially damped zoom interpolation
        this.zoom.scale += (this.zoom.targetScale - this.zoom.scale) * 0.14;
        this.zoom.x += (this.zoom.targetX - this.zoom.x) * 0.16;
        this.zoom.y += (this.zoom.targetY - this.zoom.y) * 0.16;

        // Prune expired click ripples (> 650ms)
        const now = performance.now();
        if (this.ripples.length) {
          this.ripples = this.ripples.filter((r) => now - r.start <= 650);
        }

        renderTick(
          this.hasActiveStream() ? this.video : null,
          this.zoom,
          this.ripples,
          this.hasActiveWebcam() ? this.webcamVideo : null
        );
        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    }

    stopLoop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    toggleZoomAt(u, v) {
      if (!this.clickZoomEnabled) return;
      this.ripples.push({ u, v, start: performance.now() });
      if (this.zoom.targetScale > 1.1) {
        this.zoom.targetScale = 1;
      } else {
        this.zoom.targetX = u;
        this.zoom.targetY = v;
        this.zoom.targetScale = this.zoomLevel || 1.85;
      }
    }

    setZoomLevel(level) {
      this.zoomLevel = level;
      if (this.zoom.targetScale > 1.1) {
        this.zoom.targetScale = level;
      }
    }

    resetZoom() {
      this.zoom.targetScale = 1;
      this.zoom.targetX = 0.5;
      this.zoom.targetY = 0.5;
      this.ripples = [];
    }

    startRecording(canvas, onTick, onDone) {
      if (this.isRecording || !canvas) return false;

      const hasAudio = this.hasActiveMic();
      const mimeTypes = hasAudio
        ? [
            'video/mp4;codecs=avc1,mp4a.40.2',
            'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
            'video/mp4',
            'video/webm;codecs=vp9,opus',
            'video/webm;codecs=vp8,opus',
            'video/webm'
          ]
        : [
            'video/mp4;codecs=avc1.42E01E',
            'video/mp4;codecs=avc1',
            'video/mp4',
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm'
          ];
      const mimeType = mimeTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const isMp4 = mimeType.startsWith('video/mp4');
      const ext = isMp4 ? 'mp4' : 'webm';

      const canvasStream = canvas.captureStream(60);
      const tracks = [...canvasStream.getVideoTracks()];
      if (hasAudio) {
        tracks.push(...this.micStream.getAudioTracks());
      }
      const combinedStream = new MediaStream(tracks);

      this.chunks = [];
      this.mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType: mimeType || undefined,
        videoBitsPerSecond: 6_000_000
      });

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data);
      };

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType || (isMp4 ? 'video/mp4' : 'video/webm') });
        const url = URL.createObjectURL(blob);
        this.isRecording = false;
        clearInterval(this.timerId);
        if (onDone) onDone(url, blob, ext);
      };

      this.mediaRecorder.start(250);
      this.isRecording = true;
      this.startTime = Date.now();
      this.timerId = setInterval(() => {
        const sec = Math.floor((Date.now() - this.startTime) / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        if (onTick) onTick(`${mm}:${ss}`);
      }, 250);
      return true;
    }

    stopRecording() {
      if (this.mediaRecorder && this.isRecording) {
        this.mediaRecorder.stop();
      }
    }

    stopScreenStream() {
      this.stopRecording();
      if (this.stream) {
        this.stream.getTracks().forEach((t) => t.stop());
        this.stream = null;
      }
      this.video.srcObject = null;
      this.resetZoom();
    }

    stopAllMedia() {
      this.stopScreenStream();
      this.stopLoop();
      if (this.micStream) {
        this.micStream.getTracks().forEach((t) => t.stop());
        this.micStream = null;
      }
      if (this.webcamStream) {
        this.webcamStream.getTracks().forEach((t) => t.stop());
        this.webcamStream = null;
      }
      this.webcamVideo.srcObject = null;
    }

    stopStream() {
      this.stopAllMedia();
    }
  }

  window.StageShot.Recorder = DemoRecorder;
})();
