export function compileShader(
  gl: WebGL2RenderingContext,
  type: GLenum,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('Failed to allocate WebGL2 shader object');
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'Unknown GLSL compilation error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

export function createShaderProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error('Failed to allocate WebGL2 program object');
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'Unknown GLSL link error';
    gl.deleteProgram(program);
    throw new Error(log);
  }

  return program;
}

export function createLinearTexture(
  gl: WebGL2RenderingContext,
  options: { mipmap?: boolean } = {},
): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) {
    throw new Error('Failed to allocate WebGL2 texture');
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    options.mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}

export function resizeCanvasForDpr(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext | null,
  cssWidth: number,
  cssHeight: number,
  maxDpr: number,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const targetWidth = Math.max(1, Math.round(cssWidth * dpr));
  const targetHeight = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }
  if (gl) {
    gl.viewport(0, 0, targetWidth, targetHeight);
  }
}

/**
 * Releases all WebGL2 resources and explicitly hints the browser to free GPU memory
 * immediately via WEBGL_lose_context (essential on iOS Safari / Android WebViews).
 */
export function releaseWebGLContext(
  gl: WebGL2RenderingContext,
  resources: {
    program?: WebGLProgram | null;
    vao?: WebGLVertexArrayObject | null;
    textures?: ReadonlyArray<WebGLTexture | null>;
  },
): void {
  if (resources.textures) {
    for (const tex of resources.textures) {
      if (tex) gl.deleteTexture(tex);
    }
  }
  if (resources.vao) gl.deleteVertexArray(resources.vao);
  if (resources.program) gl.deleteProgram(resources.program);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}
