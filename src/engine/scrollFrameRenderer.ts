import type { FrameSource } from '@/engine/framePreloader';
import {
  SCROLL_BLEND_FRAGMENT_SHADER,
  SCROLL_BLEND_VERTEX_SHADER,
} from '@/engine/shaders/scrollBlendShaders';
import {
  createLinearTexture,
  createShaderProgram,
  releaseWebGLContext,
  resizeCanvasForDpr,
} from '@/engine/webglUtils';

export interface ScrollRenderParams {
  readonly frameA: FrameSource;
  readonly indexA: number;
  readonly frameB: FrameSource;
  readonly indexB: number;
  readonly frameTrail: FrameSource;
  readonly indexTrail: number;
  readonly blend: number;
  readonly trailWeight: number;
  readonly finaleDim: number;
}

interface UniformLocations {
  readonly uTexA: WebGLUniformLocation | null;
  readonly uTexB: WebGLUniformLocation | null;
  readonly uTexTrail: WebGLUniformLocation | null;
  readonly uBlend: WebGLUniformLocation | null;
  readonly uTrailWeight: WebGLUniformLocation | null;
  readonly uViewportAspect: WebGLUniformLocation | null;
  readonly uImageAspect: WebGLUniformLocation | null;
  readonly uFinaleDim: WebGLUniformLocation | null;
}

export class ScrollFrameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly maxDpr: number;
  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private texA: WebGLTexture | null = null;
  private texB: WebGLTexture | null = null;
  private texTrail: WebGLTexture | null = null;
  private uniforms: UniformLocations | null = null;
  private uploadedIndexA = -1;
  private uploadedIndexB = -1;
  private uploadedIndexTrail = -1;
  private imageAspect = 16 / 9;

  constructor(canvas: HTMLCanvasElement, maxDpr: number) {
    this.canvas = canvas;
    this.maxDpr = maxDpr;
    this.initWebGL();
    if (!this.gl) {
      this.ctx2d = canvas.getContext('2d', { alpha: false });
    }
  }

  private initWebGL(): void {
    try {
      const gl = this.canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
        premultipliedAlpha: false,
      });
      if (!gl) return;

      const program = createShaderProgram(
        gl,
        SCROLL_BLEND_VERTEX_SHADER,
        SCROLL_BLEND_FRAGMENT_SHADER,
      );

      this.vao = gl.createVertexArray();
      this.texA = createLinearTexture(gl);
      this.texB = createLinearTexture(gl);
      this.texTrail = createLinearTexture(gl);
      this.uniforms = {
        uTexA: gl.getUniformLocation(program, 'uTexA'),
        uTexB: gl.getUniformLocation(program, 'uTexB'),
        uTexTrail: gl.getUniformLocation(program, 'uTexTrail'),
        uBlend: gl.getUniformLocation(program, 'uBlend'),
        uTrailWeight: gl.getUniformLocation(program, 'uTrailWeight'),
        uViewportAspect: gl.getUniformLocation(program, 'uViewportAspect'),
        uImageAspect: gl.getUniformLocation(program, 'uImageAspect'),
        uFinaleDim: gl.getUniformLocation(program, 'uFinaleDim'),
      };
      this.gl = gl;
      this.program = program;
    } catch {
      this.gl = null;
    }
  }

  resize(width: number, height: number): void {
    resizeCanvasForDpr(this.canvas, this.gl, width, height, this.maxDpr);
  }

  render(params: ScrollRenderParams): void {
    if (this.gl && this.program && this.uniforms && this.texA && this.texB && this.texTrail) {
      this.renderWebGL(params);
    } else if (this.ctx2d) {
      this.render2DFallback(params);
    }
  }

  private renderWebGL(params: ScrollRenderParams): void {
    const gl = this.gl;
    const u = this.uniforms;
    if (!gl || !u || !this.program || !this.texA || !this.texB || !this.texTrail) return;

    const srcW = params.frameA.width || 1920;
    const srcH = params.frameA.height || 1080;
    this.imageAspect = srcW / srcH;

    try {
      if (this.uploadedIndexA !== params.indexA) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texA);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.frameA);
        this.uploadedIndexA = params.indexA;
      }

      if (this.uploadedIndexB !== params.indexB) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.texB);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.frameB);
        this.uploadedIndexB = params.indexB;
      }

      if (params.trailWeight > 0.001 && this.uploadedIndexTrail !== params.indexTrail) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.texTrail);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.frameTrail);
        this.uploadedIndexTrail = params.indexTrail;
      }
    } catch {
      // Safely skip a frame if a mobile LRU bitmap closed concurrently
      return;
    }

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texA);
    gl.uniform1i(u.uTexA, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texB);
    gl.uniform1i(u.uTexB, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texTrail);
    gl.uniform1i(u.uTexTrail, 2);

    gl.uniform1f(u.uBlend, params.blend);
    gl.uniform1f(u.uTrailWeight, params.trailWeight);
    gl.uniform1f(u.uViewportAspect, this.canvas.width / Math.max(1, this.canvas.height));
    gl.uniform1f(u.uImageAspect, this.imageAspect);
    gl.uniform1f(u.uFinaleDim, params.finaleDim);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private render2DFallback(params: ScrollRenderParams): void {
    const ctx = this.ctx2d;
    if (!ctx) return;

    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const imgW = params.frameA.width || 1920;
    const imgH = params.frameA.height || 1080;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const isPortrait = cw < ch;
    const scale = isPortrait
      ? Math.min(cw / imgW, ch / imgH)
      : Math.max(cw / imgW, ch / imgH);
    const dw = imgW * scale;
    const dh = imgH * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    if (isPortrait) {
      ctx.fillStyle = '#050b10';
      ctx.fillRect(0, 0, cw, ch);
    }

    ctx.globalAlpha = 1;
    ctx.drawImage(params.frameA, dx, dy, dw, dh);
    if (params.blend > 0.01 && params.indexA !== params.indexB) {
      ctx.globalAlpha = params.blend;
      ctx.drawImage(params.frameB, dx, dy, dw, dh);
    }
    if (params.trailWeight > 0.01 && params.indexTrail !== params.indexA) {
      ctx.globalAlpha = params.trailWeight;
      ctx.drawImage(params.frameTrail, dx, dy, dw, dh);
    }
    ctx.globalAlpha = 1;

    if (params.finaleDim > 0.01) {
      ctx.fillStyle = `rgba(6, 10, 14, ${params.finaleDim * 0.76})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  dispose(): void {
    if (this.gl) {
      releaseWebGLContext(this.gl, {
        program: this.program,
        vao: this.vao,
        textures: [this.texA, this.texB, this.texTrail],
      });
      this.gl = null;
    }
  }
}
