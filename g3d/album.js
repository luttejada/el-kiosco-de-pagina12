// Álbum de estantes: cada estante quieto se dibuja en 3D una sola vez y después se pega como imagen.
// La foto se saca con el mismo encuadre y la misma resolución que la pantalla, así que no cambia ni un píxel.
import * as THREE from 'three';

const COLUMNAS = 4;
export function crearAlbum(renderer, cam) {
  // La foto se saca con bordes suavizados y se copia, ya resuelta, a una sola imagen grande.
  const revelado = new THREE.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
  revelado.isXRRenderTarget = true;   // guarda los colores como los guarda la pantalla: la mezcla de las sombras queda igual
  revelado.texture.internalFormat = 'RGBA8';   // si no, la copia suavizada queda en otro formato y sale vacía
  let hoja = null, celda = { w: 0, h: 0 }, filas = 0, libres = [], clave = '', M = null;

  const copia = (mapa) => new THREE.ShaderMaterial({
    uniforms: { mapa: { value: mapa } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D mapa; varying vec2 v; void main(){ gl_FragColor = texture2D(mapa, v); }',
  });
  const escenaCopia = new THREE.Scene(), escenaHoja = new THREE.Scene(), camara = new THREE.Camera();
  const matCopia = copia(revelado.texture); matCopia.blending = THREE.NoBlending;
  const cuadroCopia = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matCopia); cuadroCopia.frustumCulled = false; escenaCopia.add(cuadroCopia);
  const MAX = 40, pos = new Float32Array(MAX * 12), uv = new Float32Array(MAX * 8), indice = [];
  for (let i = 0; i < MAX; i++) indice.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 2, 4 * i + 1, 4 * i + 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(indice);
  const matHoja = copia(null); matHoja.transparent = true; matHoja.premultipliedAlpha = true;
  const pegadas = new THREE.Mesh(geo, matHoja); pegadas.frustumCulled = false; escenaHoja.add(pegadas);
  let duenios = new Set();

  function vaciar() { for (const c of duenios) c.foto = null; duenios.clear(); libres = Array.from({ length: COLUMNAS * filas }, (_, i) => i); }
  function soltar(c) { if (c.foto) { libres.push(c.foto.lugar); c.foto = null; } duenios.delete(c); }
  function medir({ ox, oy, cw, ch, gh, pr, kw, geo: g, sinMovimiento }) {
    // Three redondea el recuadro del tablero a píxeles enteros. La foto usa esa misma escala.
    const w = Math.round(cw * pr), h = Math.round(ch * pr);
    M = { w, h, ex: w / cw, ey: h / ch, kw, borde: Math.ceil((Math.max(g.gx, g.gy) / 2 + 2) * pr) };
    const k = [w, h, kw, pr, g.shelfW, g.shelfH, g.iw, g.ih, g.vw, g.pad, g.plank, g.fondo, g.gx, g.gy, sinMovimiento].join();
    if (k !== clave) { clave = k; vaciar(); }
  }
  const vale = (c) => !!c.foto && c.foto.cuenta === c.cuenta && c.foto.w === c.r.w && c.foto.h === c.r.h;
  function agrandar(w, h) {
    const cabe = w <= celda.w && h <= celda.h;
    if (cabe && libres.length) return;
    if (!cabe) celda = { w: Math.max(w, celda.w), h: Math.max(h, celda.h) };
    if (!cabe || !filas) filas = Math.max(filas, 7); else filas += 2;
    vaciar(); hoja?.dispose();
    hoja = new THREE.WebGLRenderTarget(celda.w * COLUMNAS, celda.h * filas, { depthBuffer: false, generateMipmaps: false });
    matHoja.uniforms.mapa.value = hoja.texture; revelado.setSize(celda.w, celda.h);
  }
  function sacar(c, pase) {
    const { r } = c, x0 = Math.floor(r.x * M.ex) - M.borde, x1 = Math.ceil((r.x + r.w) * M.ex) + M.borde;
    const y0 = Math.floor(r.y * M.ey) - M.borde, y1 = Math.ceil((r.y + r.h) * M.ey) + M.borde, w = x1 - x0, h = y1 - y0;
    if (c.foto) soltar(c);
    agrandar(w + 2, h + 2);
    const lugar = libres.pop(), X = (lugar % COLUMNAS) * celda.w + 1, Y = Math.floor(lugar / COLUMNAS) * celda.h + 1;
    const antes = renderer.getRenderTarget();
    revelado.viewport.set(0, 0, w, h); revelado.scissorTest = false;
    renderer.setRenderTarget(revelado);
    renderer.clear(true, true, true);
    pase(c.escena, c.ojo, { l: x0 / M.ex * M.kw, r: x1 / M.ex * M.kw, t: -y0 / M.ey * M.kw, b: -y1 / M.ey * M.kw });
    // copiar a su lugar, con el borde vacío alrededor
    const uvs = cuadroCopia.geometry.attributes.uv, u = w / celda.w, v = h / celda.h;
    uvs.setXY(0, 0, v); uvs.setXY(1, u, v); uvs.setXY(2, 0, 0); uvs.setXY(3, u, 0); uvs.needsUpdate = true;
    hoja.viewport.set(X, Y, w, h); hoja.scissorTest = false;
    renderer.setRenderTarget(hoja); renderer.render(escenaCopia, camara);
    renderer.setRenderTarget(antes);
    c.foto = { lugar, X, Y, dx: x0 - r.x * M.ex, dy: y0 - r.y * M.ey, pw: w, ph: h, w: r.w, h: r.h, cuenta: c.cuenta };
    duenios.add(c);
  }
  function pegar(lista) {
    let n = 0;
    for (const { foto: f, r } of lista) {
      if (!f || n === MAX) continue;
      const x = (r.x * M.ex + f.dx) / M.w * 2 - 1, X = x + f.pw / M.w * 2, y = 1 - (r.y * M.ey + f.dy) / M.h * 2, Y = y - f.ph / M.h * 2;
      const W = hoja.width, H = hoja.height, u = f.X / W, U = (f.X + f.pw) / W, v = (f.Y + f.ph) / H, V = f.Y / H;
      pos.set([x, y, 0, x, Y, 0, X, y, 0, X, Y, 0], n * 12); uv.set([u, v, u, V, U, v, U, V], n * 8); n++;
    }
    if (!n) return;
    geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true; geo.setDrawRange(0, n * 6);
    renderer.render(escenaHoja, camara);
  }
  return { medir, vale, sacar, pegar, soltar, vaciar, get fotos() { return duenios.size; } };
}
