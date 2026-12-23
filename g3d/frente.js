// Frente 2 aprobado en 3D: el kiosco en la planta baja de un edificio con balcones, la verdulería a un lado,
// la puerta del edificio y la peluquería al otro. La góndola del juego se ve por la boca del kiosco.
// Modelo: prototipo3d/frente3d/frente3d.py (Blender) -> modelo/frente/frente.glb; cada pieza con su textura.
// La persiana metálica sigue a la persiana del juego (#board .cierre): baja, rebota y sube igual, con sus sonidos.
import * as THREE from 'three';

import { ambientar, subdividir, lona, lamparas } from './calle.js';
import { vestir } from './barrios.js';
import { copa, luzCalle } from './luz.js';

const DIR = new URL('./modelo/frente/', import.meta.url).href;
const TEX = {
  pared: 'pared', revoque: 'revoque', balcon: 'balcon', kiosco_frente: 'kiosco_frente', interior: 'interior',
  interior_lado: 'interior', toldo_kiosco: 'toldo_kiosco', verduleria: 'verduleria', toldo_verduleria: 'toldo_verduleria',
  peluqueria: 'peluqueria', toldo_peluqueria: 'toldo_peluqueria', puerta: 'puerta', vereda: 'vereda', cordon: 'cordon',
  persiana: 'persiana', persiana_barra: 'persiana_barra',
};
const LISOS = { canto_verde: '#2f4430', canto_verduleria: '#4a4a2c', canto_peluqueria: '#4a2f3a', sombra: '#3a2a1e', calle: '#5a4c40' };
const REPITE = ['pared', 'revoque', 'balcon', 'vereda', 'cordon', 'persiana'];
const RECORTE = ['balcon', 'kiosco_frente', 'toldo_kiosco', 'verduleria', 'toldo_verduleria', 'peluqueria', 'toldo_peluqueria', 'puerta', 'persiana_barra'];
const OSCURO = { interior_lado: 0.55, interior: 0.85 };

// Cortar los triángulos a la altura de las dos juntas para estirar sólo las columnas.
function partir(geo, alturas) {
  const g = geo.index ? geo.toNonIndexed() : geo, nombres = Object.keys(g.attributes);
  const tam = nombres.map(n => g.attributes[n].itemSize), py = tam.slice(0, nombres.indexOf('position')).reduce((a, b) => a + b, 0) + 1;
  let tri = [];
  for (let i = 0; i < g.attributes.position.count; i += 3) tri.push([0, 1, 2].map(j => nombres.flatMap((n, k) => Array.from({ length: tam[k] }, (_, c) => g.attributes[n].getComponent(i + j, c)))));
  for (const y of alturas) tri = tri.flatMap(t => {
    const lados = [[], []];
    t.forEach((a, i) => {
      const b = t[(i + 1) % 3], da = a[py] - y, db = b[py] - y;
      if (da <= 0) lados[0].push(a); if (da >= 0) lados[1].push(a);
      if (da * db < 0) { const u = da / (da - db), m = a.map((v, k) => v + (b[k] - v) * u); lados[0].push(m); lados[1].push(m); }
    });
    return lados.flatMap(p => p.length < 3 ? [] : p.slice(2).map((v, k) => [p[0], p[k + 1], v]));
  });
  const r = new THREE.BufferGeometry(), v = tri.flat();
  let o = 0;
  nombres.forEach((n, k) => { r.setAttribute(n, new THREE.Float32BufferAttribute(v.flatMap(p => p.slice(o, o + tam[k])), tam[k])); o += tam[k]; });
  return r;
}
// Los locales vecinos, la vereda y la bicicleta mantienen su tamaño.
const QUIETAS = /^(verduleria|toldo_verduleria|peluqueria|toldo_peluqueria|puerta|cordon|vereda|calle)/;
const TRAMO = [1.2, 4.7], uEstira = { value: 0 }, listos = new WeakSet();
function estirable(raiz) {
  raiz.traverse(o => {
    if (o.name === 'Bicicleta y apoyos') { o.traverse(x => { x.userData.quieta = true; }); return; }
    if (!o.isMesh || o.userData.quieta || QUIETAS.test(o.name) || listos.has(o.material)) return;
    listos.add(o.material);
    const m = o.material, antes = m.onBeforeCompile, clave = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
      antes.call(m, s, r); s.uniforms.uEstira = uEstira;
      s.vertexShader = 'uniform float uEstira;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 enCalle = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          enCalle = instanceMatrix * enCalle;
        #endif
        enCalle = modelMatrix * enCalle;
        enCalle.y += uEstira * clamp((enCalle.y - ${TRAMO[0].toFixed(2)}) / ${(TRAMO[1] - TRAMO[0]).toFixed(2)}, 0., 1.);
        gl_Position = projectionMatrix * viewMatrix * enCalle;`);
      s.fragmentShader = s.fragmentShader.includes('vec3 rayo = cameraPosition - vMundo;')
        ? 'uniform float uEstira;\n' + s.fragmentShader.replace('vec3 rayo = cameraPosition - vMundo;', 'vec3 rayo = cameraPosition - vec3(0., uEstira, 0.) - vMundo;') : s.fragmentShader;
    };
    m.customProgramCacheKey = () => clave() + '|estira';
    m.needsUpdate = true;
  });
}

export async function crearFrente(renderer, loader) {
  const tl = new THREE.TextureLoader();
  const [gltf, info, pie] = await Promise.all([
    loader.loadAsync(DIR + 'frente.glb'),
    fetch(DIR + 'frente.json').then((r) => r.json()),
    fetch(DIR + 'piezas.json').then((r) => r.json())]);
  const texturas = {};
  await Promise.all([...new Set(Object.values(TEX))].map(async (n) => {
    const t = await tl.loadAsync(DIR + n + '.webp');
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (REPITE.includes(n)) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
    texturas[n] = t;
  }));
  // uniformes compartidos: hora (toldos al viento) y la sombra de una nube que pasa despacio
  const U = { uCopa:copa(), uDetalle:{value:1}, uT: { value: 0 }, uNube: { value: -40 }, uQuieto: { value: 0 } };
  const escena = new THREE.Scene(), escenaPersiana = new THREE.Scene();
  const mats = {};
  function material(nombre, malla) {
    const tex = TEX[nombre] ? texturas[TEX[nombre]] : null;
    const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide,
      alphaTest: RECORTE.includes(nombre) ? 0.5 : 0, color: LISOS[nombre] ? new THREE.Color(LISOS[nombre]) : new THREE.Color(1, 1, 1) });
    if (OSCURO[nombre]) m.color.multiplyScalar(OSCURO[nombre]);
    let caja = null;
    const panos = {toldo_kiosco:11,toldo_verduleria:8,toldo_peluqueria:5}[nombre];
    if (panos) {
      subdividir(malla,panos);
      malla.geometry.computeBoundingBox();
      caja = malla.geometry.boundingBox;
    }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.uniforms.uArr = { value: caja ? caja.max.y : 0 }; s.uniforms.uAb = { value: caja ? caja.min.y : 0 };
      s.uniforms.uPanos = {value:panos || 1};
      const pliegue=caja ? 'varying float vPliegue;\n' : '';
      const luces=caja ? 'outgoingLight *= 1.+vPliegue;' : nombre==='kiosco_frente' ? lamparas : '';
      s.vertexShader = pliegue+'uniform float uT,uQuieto,uDetalle,uArr,uAb,uPanos;\nvarying vec3 vMundo;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (caja ? lona : ''))
          .replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = pliegue+'uniform float uT, uNube, uQuieto, uDetalle;\nuniform sampler2D uCopa;\nvarying vec3 vMundo;\n' +
        s.fragmentShader.replace('#include <opaque_fragment>', luzCalle + luces + '\n#include <opaque_fragment>');
      if (nombre==='persiana') {
        // Las 27 lamas pintadas del atlas se desplazan con la barra. Alternar
        // el recorte horizontal dentro de cada una conserva sus cantos oscuros.
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
          vec2 q = vMapUv;
          float fila = floor(q.y*27.);
          float variante = fract(sin(fila*7.917+1.3)*182.37);
          float inv = step(.5,fract(fila*.618+.2));
          float u = mix(q.x,1.-q.x,inv);
          float tramo = mix(.68,.96,fract(fila*.337+.13));
          vec2 punto = vec2(u*tramo+(1.-tramo)*variante,q.y);
          vec4 chapa = textureGrad(map,punto,dFdx(q),dFdy(q));
          float lateral = min(q.x,1.-q.x);
          float guia = smoothstep(.001,.048,lateral);
          float brillo = 1.-smoothstep(.0,.13,abs(q.x-.29+.08*q.y));
          chapa.rgb*= (.85+.23*variante)*mix(.43,1.,guia);
          chapa.rgb+=vec3(.041,.036,.02)*brillo*guia;
          diffuseColor*=chapa;
        `);
      }
    };
    m.customProgramCacheKey = () => 'frente' + (caja ? 't' : nombre==='persiana' ? 'chapa' : nombre==='kiosco_frente' ? 'luz' : '');
    mats[nombre] = m;
    return m;
  }
  const partes = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const n = (o.material && o.material.name) || o.name;
    o.material = material(n, o);
    partes[o.name] = o;
  });
  // repeticiones y tamaño de lama de la persiana
  const persiana = partes.persiana, barra = partes.persiana_barra;
  escena.add(gltf.scene);
  const encuadrarCalle=ambientar(escena,U);
  for (const o of [persiana, barra]) { o.removeFromParent(); escenaPersiana.add(o); }
  const [a0, b0, a1, b1] = info.boca, H = info.persiana_alto;
  const texP = texturas.persiana, lamaAlto = (a1 - a0) * pie.persiana.h / pie.persiana.w;
  persiana.position.y = b1; barra.position.y = b1;
  for (const o of Object.values(partes)) if (!QUIETAS.test(o.name) && !o.name.startsWith('toldo')) o.geometry = partir(o.geometry, TRAMO);
  estirable(escena); estirable(escenaPersiana);
  const vestirBarrio = vestir(escena, texturas, mats, tl);
  // la sombra del rollo sobre la chapa (arriba, más oscura)
  const fijo = { boca: info.boca };
  return {
    barrio(i) { vestirBarrio(i); estirable(escena); },
    estirar(alto) { uEstira.value = alto; },
    encuadrarCalle, escena, escenaPersiana, boca: info.boca, U,
    persiana(f) {   // f: 0 arriba (abierta) .. 1 abajo (cerrada)
      const vis = f > 0.003;
      persiana.visible = barra.visible = vis;
      if (!vis) return;
      const h = Math.max(1e-3, f * H);
      persiana.scale.y = h; persiana.position.y = b1;
      texP.repeat.set(1, h / lamaAlto); texP.offset.set(0, (H-h) / lamaAlto);
      barra.position.y = b1 - h;
    },
    fijo,
  };
}
