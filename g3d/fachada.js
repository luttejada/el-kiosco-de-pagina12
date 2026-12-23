// Foto de la calle y el frente del kiosco, para cuando redibujarlos es caro.
import * as THREE from 'three';

export function crearFachada(renderer) {
  const foto = new THREE.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  foto.isXRRenderTarget = true; foto.texture.internalFormat = 'RGBA8';   // mismos colores que la pantalla (ver album.js)
  const mat = new THREE.ShaderMaterial({ uniforms: { mapa: { value: foto.texture } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D mapa; void main(){ gl_FragColor = texelFetch(mapa, ivec2(gl_FragCoord.xy), 0); }' });
  const hoja = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), escenaHoja = new THREE.Scene(), camara = new THREE.Camera(), tam = new THREE.Vector2();
  hoja.frustumCulled = false; escenaHoja.add(hoja);
  let clave = '', desde = 0, tomas = 0;
  const ESPERAS = [0, 500, 1600, 4000];   // se repite por si una pintura del barrio terminó de cargar después
  return {
    falta: (t) => tomas > 0 && tomas < ESPERAS.length && t - desde >= ESPERAS[tomas],
    lista: (k, t) => k !== '' && k === clave && !(tomas < ESPERAS.length && t - desde >= ESPERAS[tomas]),
    invalidar() { clave = ''; tomas = 0; },
    dibujar(k, t, escena, cam) {
      if (k !== clave) { clave = k; desde = t; tomas = 0; }
      if (tomas < ESPERAS.length && t - desde >= ESPERAS[tomas]) {
        tomas++;
        renderer.getDrawingBufferSize(tam);
        if (foto.width !== tam.x || foto.height !== tam.y) foto.setSize(tam.x, tam.y);
        const antes = renderer.getRenderTarget();
        renderer.setRenderTarget(foto); renderer.clear(true, true, true); renderer.render(escena, cam); renderer.setRenderTarget(antes);
      }
      renderer.render(escenaHoja, camara);
    },
  };
}
