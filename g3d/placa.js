// ¿Hay placa de video? Con la aceleración por hardware apagada, el navegador dibuja el 3D con el procesador.
// Ahí redibujar la calle entera cuesta más de 100 ms: se guarda como foto y sólo se dibuja lo que cambia.
export const sinPlaca = (() => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl) return false;
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  const nombre = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(nombre);
})();
