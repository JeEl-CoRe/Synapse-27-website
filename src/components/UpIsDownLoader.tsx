import React, { useEffect, useRef, useState } from 'react';
import { Compass, Volume2 } from 'lucide-react';
import { MEDIA_CONFIG } from '@/config/media';
import {
  UP_IS_DOWN_FRAGMENT_SHADER,
  UP_IS_DOWN_VERTEX_SHADER,
} from '@/engine/shaders/upIsDownShaders';
import {
  createLinearTexture,
  createShaderProgram,
  releaseWebGLContext,
  resizeCanvasForDpr,
} from '@/engine/webglUtils';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getDeviceProfile } from '@/utils/device';
import { easeInOutCubic } from '@/utils/math';

interface UpIsDownLoaderProps {
  readonly assetProgress: number;
  readonly assetsReady: boolean;
  readonly exiting: boolean;
  readonly onJoinCrew: () => void;
}

const TOTAL_INTRO_MS = MEDIA_CONFIG.upIsDownHoldMs + MEDIA_CONFIG.upIsDownTurnMs;

function getStatusMessage(percent: number): string {
  if (percent < 25) return 'Beneath the Surface · Upside Down...';
  if (percent < 62) return 'Now Up Is Down · Turning the Ship...';
  if (percent < 95) return 'Rising Toward the Inverted Horizon...';
  return 'All Hands Ready — Take the Helm';
}

export const UpIsDownLoader: React.FC<UpIsDownLoaderProps> = ({
  assetProgress,
  assetsReady,
  exiting,
  onJoinCrew,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverTargetRef = useRef(0);
  const reducedMotion = useReducedMotion();

  const [flipProgress, setFlipProgress] = useState(0);
  const [flipComplete, setFlipComplete] = useState(false);
  const [isHoveringBtn, setIsHoveringBtn] = useState(false);

  const readyForCrew = flipComplete && assetsReady;

  useEffect(() => {
    hoverTargetRef.current = isHoveringBtn ? 1 : 0;
  }, [isHoveringBtn]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { maxDpr } = getDeviceProfile();
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });

    const img = new Image();
    img.decoding = 'async';
    img.src = MEDIA_CONFIG.upIsDownImageUrl;

    let textureLoaded = false;
    let imageFade = 0;

    let program: WebGLProgram | null = null;
    let vao: WebGLVertexArrayObject | null = null;
    let tex: WebGLTexture | null = null;
    let uniforms: {
      uTex: WebGLUniformLocation | null;
      uAspect: WebGLUniformLocation | null;
      uAngle: WebGLUniformLocation | null;
      uTime: WebGLUniformLocation | null;
      uWaterlineY: WebGLUniformLocation | null;
      uHoverWaves: WebGLUniformLocation | null;
      uImageReady: WebGLUniformLocation | null;
    } | null = null;

    if (gl) {
      try {
        program = createShaderProgram(gl, UP_IS_DOWN_VERTEX_SHADER, UP_IS_DOWN_FRAGMENT_SHADER);
        vao = gl.createVertexArray();
        tex = createLinearTexture(gl, { mipmap: true });
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([8, 28, 34, 255]),
        );
        uniforms = {
          uTex: gl.getUniformLocation(program, 'uTex'),
          uAspect: gl.getUniformLocation(program, 'uAspect'),
          uAngle: gl.getUniformLocation(program, 'uAngle'),
          uTime: gl.getUniformLocation(program, 'uTime'),
          uWaterlineY: gl.getUniformLocation(program, 'uWaterlineY'),
          uHoverWaves: gl.getUniformLocation(program, 'uHoverWaves'),
          uImageReady: gl.getUniformLocation(program, 'uImageReady'),
        };
      } catch {
        program = null;
      }
    }

    const ctx2d = !gl ? canvas.getContext('2d', { alpha: false }) : null;

    img.onload = () => {
      textureLoaded = true;
      if (gl && tex) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    };

    const handleResize = () => {
      resizeCanvasForDpr(canvas, gl, window.innerWidth, window.innerHeight, maxDpr);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const startTime = performance.now();
    let lastTs = startTime;
    let smoothHover = 0;
    let markedDone = false;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const elapsed = now - startTime;

      if (textureLoaded && imageFade < 1) {
        imageFade = Math.min(1, imageFade + dt * 2.4);
      }

      const rawTurn = reducedMotion
        ? 1
        : Math.max(
            0,
            Math.min(1, (elapsed - MEDIA_CONFIG.upIsDownHoldMs) / MEDIA_CONFIG.upIsDownTurnMs),
          );
      const easedTurn = easeInOutCubic(rawTurn);

      const overallPct = reducedMotion ? 100 : Math.min(100, Math.round((elapsed / TOTAL_INTRO_MS) * 100));
      setFlipProgress((prev) => (overallPct !== prev ? overallPct : prev));

      if ((reducedMotion || elapsed >= TOTAL_INTRO_MS) && !markedDone) {
        markedDone = true;
        setFlipComplete(true);
      }

      const hoverDamp = 1 - Math.exp(-5.2 * dt);
      smoothHover += (hoverTargetRef.current - smoothHover) * hoverDamp;

      const postSway =
        markedDone && !reducedMotion
          ? Math.sin(elapsed * 0.00085) * 0.016 * (1 + smoothHover * 1.4)
          : 0;
      const angle = easedTurn * Math.PI + postSway;

      if (gl && program && vao && tex && uniforms) {
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);

        gl.uniform1i(uniforms.uTex, 0);
        gl.uniform1f(uniforms.uAspect, canvas.width / Math.max(1, canvas.height));
        gl.uniform1f(uniforms.uAngle, angle);
        gl.uniform1f(uniforms.uTime, reducedMotion ? 0 : elapsed * 0.001);
        gl.uniform1f(uniforms.uWaterlineY, MEDIA_CONFIG.upIsDownWaterlineY);
        gl.uniform1f(uniforms.uHoverWaves, smoothHover);
        gl.uniform1f(uniforms.uImageReady, imageFade);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (ctx2d && textureLoaded) {
        const cw = canvas.width;
        const ch = canvas.height;
        const diag = Math.hypot(cw, ch) * 1.04;
        ctx2d.save();
        ctx2d.fillStyle = '#06151a';
        ctx2d.fillRect(0, 0, cw, ch);
        ctx2d.translate(cw / 2, ch / 2);
        ctx2d.rotate(angle);
        ctx2d.drawImage(img, -diag / 2, -diag / 2, diag, diag);
        ctx2d.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (gl) {
        releaseWebGLContext(gl, { program, vao, textures: [tex] });
      }
    };
  }, [reducedMotion]);

  const displayPercent = readyForCrew
    ? 100
    : Math.min(99, Math.round(flipProgress * 0.72 + assetProgress * 0.28));

  return (
    <section
      className={`upisdown-stage ${exiting ? 'upisdown-stage--exit' : ''}`}
      aria-label="Synapse 27 Underwater Ship Flip Entrance"
    >
      <canvas ref={canvasRef} className="upisdown-canvas" aria-hidden="true" />

      <div
        className={`ocean-wave-overlay ${isHoveringBtn ? 'ocean-wave-overlay--active' : ''}`}
        aria-hidden="true"
      >
        <svg
          className="ocean-wave-svg ocean-wave-svg--back"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
        >
          <path d="M0,120 C220,40 420,190 720,110 C1020,30 1220,175 1440,105 L1440,220 L0,220 Z" />
        </svg>
        <svg
          className="ocean-wave-svg ocean-wave-svg--front"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
        >
          <path d="M0,145 C260,75 480,205 780,125 C1060,55 1250,185 1440,125 L1440,220 L0,220 Z" />
        </svg>
      </div>

      <div
        className={`upisdown-loading-hud ${readyForCrew ? 'upisdown-loading-hud--hidden' : ''}`}
        role="status"
        aria-live="polite"
      >
        <div className="upisdown-loading-meta">
          <span className="upisdown-status-text">{getStatusMessage(displayPercent)}</span>
          <span className="upisdown-percent">{displayPercent}%</span>
        </div>
        <div className="upisdown-progress-track">
          <div className="upisdown-progress-fill" style={{ width: `${displayPercent}%` }} />
        </div>
      </div>

      <div className={`upisdown-cta-layer ${readyForCrew ? 'upisdown-cta-layer--visible' : ''}`}>
        <p className="upisdown-kicker">Synapse’27 · Up Is Down</p>

        <button
          type="button"
          id="join-the-crew-btn"
          className="wave-crew-btn"
          onClick={onJoinCrew}
          onMouseEnter={() => setIsHoveringBtn(true)}
          onMouseLeave={() => setIsHoveringBtn(false)}
          onFocus={() => setIsHoveringBtn(true)}
          onBlur={() => setIsHoveringBtn(false)}
          disabled={!readyForCrew}
        >
          <span className="wave-btn-liquid" aria-hidden="true">
            <svg
              className="wave-btn-svg wave-btn-svg--1"
              viewBox="0 0 600 120"
              preserveAspectRatio="none"
            >
              <path d="M0,42 C75,10 150,74 225,42 C300,10 375,74 450,42 C525,10 562,56 600,42 L600,120 L0,120 Z" />
            </svg>
            <svg
              className="wave-btn-svg wave-btn-svg--2"
              viewBox="0 0 600 120"
              preserveAspectRatio="none"
            >
              <path d="M0,52 C80,82 160,18 240,52 C320,82 400,18 480,52 C540,76 575,38 600,52 L600,120 L0,120 Z" />
            </svg>
            <svg
              className="wave-btn-svg wave-btn-svg--3"
              viewBox="0 0 600 120"
              preserveAspectRatio="none"
            >
              <path d="M0,62 C95,32 185,90 285,60 C385,30 480,88 600,58 L600,120 L0,120 Z" />
            </svg>
          </span>

          <span className="wave-btn-content">
            <Compass size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>Join the Crew</span>
          </span>
        </button>

        <span className="upisdown-audio-hint">
          <Volume2 size={13} aria-hidden="true" />
          <span>Click to set sail with music</span>
        </span>
      </div>
    </section>
  );
};
