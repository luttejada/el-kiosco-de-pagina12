// Góndola en 3D (maqueta de cartón) por encima del tablero del juego.
// El juego sigue siendo el mismo: reglas, toques, arrastres, sonidos y animaciones las maneja el tablero
// de siempre (#board). Este módulo sólo lo dibuja en 3D: cada cuadro lee dónde está cada estante y cada
// producto del tablero (incluidas sus animaciones) y pone ahí el cubículo y el producto de cartón.
// Si WebGL no está, no se activa y el juego queda como el original.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { iluminarFondo, luzEstante } from './luz.js';
import { abrirFicha } from './apertura.js';
import { crearRotativa } from './rotativa.js';
import { prepararAcabado, iluminarProducto, sombraProducto } from './materiales.js';
import { preparar } from './exhibicion.js';
import { crearBandeja } from './bandeja.js';
import { crearFrente } from './frente.js';
import { crearAlbum } from './album.js';
import { abrir } from './abrir.js';
import { sinPlaca } from './placa.js';
import { crearFachada } from './fachada.js';

const RAIZ = new URL('./', import.meta.url).href;
const q = new URLSearchParams(location.search);
if (q.has('2d')) await new Promise(() => {});   // ?2d: queda el tablero 2D original

// ---------- constantes de la caja aprobada (unidades de la maqueta) ----------
const D = 2.12;                          // distancia del ojo al frente de las cajas (la del boceto aprobado)
const EXTRAS = [0, 0.06, 0.12, 0.18, 0.24, 0.30];   // cajas más altas (franja del medio repetida)
const Z_FRENTE = -0.06, Z_ATRAS = [-0.06, -0.102, -0.128];
const frenteListon = nivel => Z_ATRAS[nivel] + .032;
const ALZA = 0.035;                      // cuánto sale hacia adelante lo que va en la mano
const BRILLO = [[1, 1], [0.40, 0.50], [0.40, 0.50]];   // como el tablero: brillo y saturación de las capas de atrás
// colores pintados del fondo de cada cubículo (los mismos seis del juego original, en el mismo orden)
const PINTURA = { crema: '#f9d9ac', rosa: '#feb9a6', malva: '#d4abbe', gris: '#e3d8d2', celeste: '#c3d6fd', verde: '#b6eccf' };
const colorDe = (i, cart) => cart ? 'celeste' : [1, 9, 10, 11].includes(i) ? 'rosa' : i === 3 ? 'malva' : i === 6 ? 'gris'
  : [7, 12, 13, 14].includes(i) ? 'celeste' : i === 8 ? 'verde' : 'crema';
const PROTO3 = ['mate', 'sifon', 'alfajor'];
const NUEVOS = ['diario', 'radio', 'casete', 'bondi', 'pinguino', 'empanada', 'ancho', 'damajuana', 'pava', 'chupetin', 'joystick',
  'vinilo', 'balero', 'bombo', 'pelota', 'bandoneon', 'subte', 'maquina', 'envuelto', 'caja', 'caramelo'];

// ---------- renderer ----------
const lienzo = document.createElement('canvas');
lienzo.id = 'g3d'; lienzo.setAttribute('aria-hidden', 'true');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !sinPlaca, preserveDrawingBuffer: sinPlaca, alpha: true, powerPreference: 'high-performance' });
} catch (e) { console.info('Kiosco: sin WebGL, queda el tablero 2D'); await new Promise(() => {}); }
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
const cam = new THREE.PerspectiveCamera(10, 1, 0.05, 20);

const ktx2 = new KTX2Loader().setTranscoderPath(RAIZ + 'vendor/addons/libs/basis/').detectSupport(renderer);
const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
const glb = (u) => loader.loadAsync(RAIZ + 'modelo/' + u);
const json = (u) => fetch(RAIZ + 'modelo/' + u).then((r) => r.json());
const nombreDe = (o) => (o.name || (o.parent && o.parent.name) || '').replace(/[._]\d+$/, '');

// ---------- materiales ----------
const LOD = { value: 0 };
const LUZ_MESA = { value: new THREE.Vector3(0, 1, 1) };
// Cartón del cubículo: la textura pintada, con el nivel de detalle fijo (como el prototipo aprobado).
// pared: el interior (fondo y costados) va pintado con el color del cubículo, conservando las fibras del cartón.
function matCaja(map, halo, espejo, recorte, pared) {
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (espejo === 'B') { map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.needsUpdate = true; }
  }
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, transparent: halo, depthWrite: !halo, depthTest: !halo, toneMapped: false });
  const niveles = map && map.mipmaps && map.mipmaps.length ? map.mipmaps.length - 1 : 0;
  const tipo = (recorte ? 'r' : espejo || 'c') + (pared ? 'p' : '');
  m.userData.tinte = pared ? { value: new THREE.Vector4(1, 1, 1, 0) } : null;
  m.userData.adentro = pared ? { value: pared.clone() } : null;
  m.userData.recorte = recorte;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLod = LOD;
    let extra = '';
    if (recorte) { sh.uniforms.uRec = recorte; extra += 'if (vMundo.x < uRec.x || vMundo.x > uRec.y || vMundo.y < uRec.z || vMundo.y > uRec.w) discard;\n'; }
    if (espejo) { sh.uniforms.uLuz = LUZ_MESA; extra += 'diffuseColor.rgb *= mix(0.3, 1.0, 1.0 - smoothstep(uLuz.y, uLuz.y + uLuz.z, abs(vMundo.x - uLuz.x)));\n'; }
    if (pared) {
      sh.uniforms.uTinte = m.userData.tinte; sh.uniforms.uAdentro = m.userData.adentro;
      extra += 'float lu = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));\n' +
        'float kp = uTinte.a * smoothstep(0.55, 0.85, abs(dot(normalize(vNormObj), uAdentro)));\n' +
        'diffuseColor.rgb = mix(diffuseColor.rgb, uTinte.rgb * clamp(lu * 2.3, 0.0, 1.12), kp);\n';
    }
    sh.vertexShader = 'varying vec3 vMundo;\nvarying vec3 vNormObj;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvNormObj = normal;');
    const uv = espejo === 'B' ? 'espejoB(vMapUv)' : espejo === 'C' ? 'espejoC(vMapUv)' : 'vMapUv';
    sh.fragmentShader = 'uniform float uLod;\nuniform vec4 uRec;\nuniform vec3 uLuz;\nuniform vec4 uTinte;\nuniform vec3 uAdentro;\nvarying vec3 vMundo;\nvarying vec3 vNormObj;\n' +
      'float tri(float t, float w) { return w - abs(mod(t, 2.0 * w) - w); }\n' +
      'float espejoPx(float px) { if (px < 0.0) return tri(px, 200.0); if (px > 1536.0) return 1536.0 - tri(px - 1536.0, 200.0); return px; }\n' +
      'vec2 espejoC(vec2 uv) { float px = espejoPx(uv.x * 1664.0 - 64.0); return vec2((px + 64.0) / 1664.0, uv.y); }\n' +
      'vec2 espejoB(vec2 uv) { float px = uv.x * 3072.0 - 768.0; px = espejoPx(px); return vec2((px + 768.0) / 3072.0, uv.y); }\n' +
      sh.fragmentShader.replace('#include <map_fragment>',
        'vec4 sampledDiffuseColor = textureLod( map, ' + uv + ', min( uLod, ' + niveles.toFixed(1) + ' ) );\ndiffuseColor *= sampledDiffuseColor;\n' + extra);
  };
  m.customProgramCacheKey = () => 'caja' + niveles + tipo;
  return m;
}
// Producto: la pintura de Codex (frente, perfil y atrás mezclados según hacia dónde mira cada cara),
// con el brillo y la saturación de su capa (los de atrás, más oscuros, como en el tablero).
const LUZ = new THREE.Vector3(-1.25, 1.05, 1.35).normalize();
// Luz común a los modelos del prototipo, las caras pintadas y sus accesorios.
function matProducto(map, conPerfil, tipo, color) {
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy(); }
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  if (color) m.color.copy(color);
  const tono = { value: new THREE.Vector2(1, 1) };
  m.userData.tono = tono;
  m.onBeforeCompile = (s) => {
    s.uniforms.uL = { value: LUZ }; s.uniforms.uTono = tono;
    s.vertexShader = 'varying vec3 vNm;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvNm = normalize(normalMatrix * normal);');
    if (conPerfil) {
      s.vertexShader = 'attribute vec2 uvPerfil;\nattribute vec4 pesos;\nvarying vec2 vUvP;\nvarying vec4 vPes;\n' +
        s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvP = uvPerfil; vPes = pesos;');
      s.fragmentShader = 'varying vec2 vUvP;\nvarying vec4 vPes;\n' + s.fragmentShader.replace('#include <map_fragment>',
        `vec4 cF = texture2D(map, vMapUv, -0.38); vec4 cP = texture2D(map, vUvP); vec4 cB = textureLod(map, vMapUv, 6.0) * 0.72;
         vec3 w = vPes.rgb / max(1e-3, vPes.r + vPes.g + vPes.b);
         diffuseColor *= vec4(cF.rgb * w.r + cP.rgb * w.g + cB.rgb * w.b, 1.0);`);
    }
    iluminarProducto(s);
  };
  m.customProgramCacheKey = () => 'prod' + (conPerfil ? 1 : tipo === 'detalle' ? 2 : 0);
  return m;
}
// contorno blanco del producto elegido o en la mano (como el borde blanco del tablero)
const matContorno = new THREE.MeshBasicMaterial({ color: 0xfff6dc, side: THREE.BackSide, toneMapped: false });
matContorno.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * 0.00335;');
};

// ---------- carga ----------
// Cargar el frente mientras se decodifican los productos. Reservar la mesa
// para ?sinfrente o para el caso en que no se consiguió armar la fachada.
const frenteListo = q.has('sinfrente') ? null :
  crearFrente(renderer,loader).catch(e=>{console.warn('Kiosco: sin frente 3D',e); return null;});
// Los mismos modelos con menos triángulos (fuentes/livianos). Si falta el archivo o el navegador no lo abre, van los originales.
const livianosListos = Promise.all([json('livianos.json'), fetch(RAIZ + 'modelo/livianos.bin').then(abrir)])
  .then(([mapa, datos]) => {
    const n = datos.byteLength / 2, bajo = new Uint8Array(datos, 0, n), alto = new Uint8Array(datos, n), indices = new Uint16Array(n);
    for (let i = 0; i < n; i++) indices[i] = (i < 3 ? 0 : indices[i - 3]) + (bajo[i] | alto[i] << 8);
    return { mapa, indices };
  }).catch(e => { console.warn('Kiosco: modelos completos', e); return null; });
const [FR, LIVIANOS, CJ, gCaja, gProd3, ...resto] = await Promise.all([
  frenteListo, livianosListos, json('caja.json'),
  glb('caja.glb'), glb('productos.glb'),
  ...EXTRAS.map((e) => glb('cajas/' + String(Math.round(e * 1000)).padStart(3, '0') + '.glb')),
  ...NUEVOS.map((n) => glb('prod/' + n + '.glb'))]);
const gVariantes = resto.slice(0, EXTRAS.length), gNuevos = resto.slice(EXTRAS.length);
// frente de la cuadra (aprobado): la góndola se ve adentro del kiosco. ?sinfrente: la mesa en penumbra de antes.

const camF = new THREE.PerspectiveCamera(16, 1, 0.5, 400);

function alivianar(geo, nombre) {
  if (geo.userData.liviana) return;
  geo.userData.liviana = true;
  const [desde, largo, vertices] = LIVIANOS?.mapa[nombre] || [];
  if (vertices === geo.attributes.position.count) geo.setIndex(new THREE.BufferAttribute(LIVIANOS.indices.subarray(desde, desde + largo), 1));
}
const W0 = CJ.xr - CJ.xl, H0 = CJ.z_top_out - CJ.z_mesa, CX = (CJ.xl + CJ.xr) / 2;
const pisoY = (d) => CJ.z_piso_frente + (CJ.z_piso_fondo - CJ.z_piso_frente) * d / CJ.y_fondo;

// materiales de la caja por pieza (texturas de la caja aprobada)
const MAT_CAJA = {};
gCaja.scene.traverse((o) => { if (o.isMesh && !MAT_CAJA[nombreDe(o)]) MAT_CAJA[nombreDe(o)] = o.material; });
// las cajas altas traen sus coordenadas de textura sin comprimir: la textura va sin la corrección de la caja base
const PLANOS = new Map();
function mapaPlano(map) {
  if (!map) return map;
  if (!PLANOS.has(map)) {
    const t = map.clone(); t.offset.set(0, 0); t.repeat.set(1, 1); t.rotation = 0; t.center.set(0, 0); t.matrixAutoUpdate = true; t.updateMatrix();
    PLANOS.set(map, t);
  }
  return PLANOS.get(map);
}
const ADENTRO = { fondo: new THREE.Vector3(0, 0, 1), lat_izq: new THREE.Vector3(1, 0, 0), lat_der: new THREE.Vector3(-1, 0, 0) };

// productos: geometría y textura de cada uno (todos con el origen en la base, mirando hacia +z)
const PROD = {};
gNuevos.forEach((g, k) => {
  g.scene.traverse((o) => {
    if (!o.isMesh || PROD[NUEVOS[k]]) return;
    o.geometry.setAttribute('uvPerfil', o.geometry.attributes.uv1);
    o.geometry.setAttribute('pesos', o.geometry.attributes.color);
    o.updateWorldMatrix(true, false);
    PROD[NUEVOS[k]] = { ...preparar(NUEVOS[k],o), map:o.material.map };
  });
});
gProd3.scene.traverse((o) => {
  const n = nombreDe(o);
  if (!PROTO3.includes(n) || PROD[n]) return;
  // el mate, el sifón y el alfajor del prototipo pueden ser un grupo (pirotín, bombilla): se copian enteros
  o.updateWorldMatrix(true, true);
  const raiz = o.clone(true);
  raiz.position.set(0, 0, 0); raiz.rotation.set(0, 0, 0); raiz.scale.setScalar(1);
  PROD[n] = { proto: raiz };
});
function nuevoModelo(t) {
  const p = PROD[t] || PROD.caja;
  const g = new THREE.Group(), pieza = new THREE.Group();
  g.add(pieza);
  const mats = [], contorno = [];
  function incluir(m, material, nombre) {
    prepararAcabado(m.geometry,material.vertexColors?'detalle':t);
    alivianar(m.geometry, nombre);   // después del acabado: el relieve se calcula con el modelo completo
    m.material = material;
    mats.push(material);
    const c = new THREE.Mesh(m.geometry, matContorno);
    c.visible = false; c.renderOrder = -1;
    m.add(c); contorno.push(c);
  }
  if (p.geo) {
    const m = new THREE.Mesh(p.geo, null);
    pieza.add(m);
    incluir(m, matProducto(p.map, true, t), 'p/' + (PROD[t] ? t : 'caja'));
    if (p.detalle) {
      const detalle = new THREE.Mesh(p.detalle, null);
      const mat = matProducto(null, false, 'detalle');
      mat.vertexColors = true;
      pieza.add(detalle); incluir(detalle, mat, 'd/' + t);
    }
  } else {
    const r = p.proto.clone(true); pieza.add(r);
    const mallas = []; r.traverse((o) => { if (o.isMesh) mallas.push(o); });
    mallas.forEach((o, k) => incluir(o, matProducto(o.material.map, false, t, o.material.map ? null : o.material.color), 'q/' + t + '/' + k));
  }
  // Un centro y un pie para toda la pieza, incluidos el envoltorio y los accesorios.
  if (!p.tam) {
    const bb = new THREE.Box3().setFromObject(pieza, true);
    p.tam = bb.getSize(new THREE.Vector3());
    p.origen = bb.getCenter(new THREE.Vector3()).negate();
    p.origen.y = -bb.min.y;
  }
  pieza.position.copy(p.origen);
  g.userData = {mats, contorno, tam:p.tam};
  return g;
}
// ---------- entorno: mesa y kiosco en penumbra detrás de la góndola ----------
const escenaFondo = new THREE.Scene();
const entorno = new THREE.Group();
if (!FR) {
  const [gEntorno,gCentro] = await Promise.all([glb('entorno.glb'), glb('centro.glb')]);
  for (const [g, modo] of [[gEntorno, 'B'], [gCentro, 'C']]) {
    g.scene.traverse((o) => { if (o.isMesh) o.material = matCaja(o.material.map, false, modo); });
    entorno.add(g.scene);
  }
  { // sin grietas entre la mesa del centro y la de afuera (copia apenas más abajo)
    const mallas = []; gEntorno.scene.traverse((o) => { if (o.isMesh) mallas.push(o); });
    for (const o of mallas) {
      o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
      const horizontal = (b.max.y - b.min.y) < (b.max.z - b.min.z);
      const c = new THREE.Mesh(o.geometry, o.material);
      c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale);
      if (horizontal) c.position.y -= 0.0015; else c.position.z -= 0.004;
      c.renderOrder = -1; o.parent.add(c);
    }
  }
  escenaFondo.add(entorno);
}

// ---------- cubículos ----------
const cajas = new Map();   // elemento .shelf -> cubículo 3D
// Una sola copia por altura. Sólo se agrupan piezas opacas del mismo
// atlas sin tinte, iluminación local ni recorte independiente.
const plantillas = new Map(), planosFijos = new Map();
function materialFijo(mapa) {
  if (!planosFijos.has(mapa)) planosFijos.set(mapa,matCaja(mapaPlano(mapa),false,false,null));
  return planosFijos.get(mapa);
}
function plantilla(v) {
  if (plantillas.has(v)) return plantillas.get(v);
  const partes = [], fijas = new Map();
  gVariantes[v].scene.traverse(o=>{
    if (!o.isMesh) return;
    o.updateWorldMatrix(true,false);
    const nombre=nombreDe(o), base=MAT_CAJA[nombre] || MAT_CAJA.fondo;
    if (base.transparent || ADENTRO[nombre]) {
      partes.push({nombre,base,geo:o.geometry,matriz:o.matrixWorld});
    } else {
      if (!fijas.has(base.map)) fijas.set(base.map,[]);
      fijas.get(base.map).push(o);
    }
  });
  for (const [mapa,objetos] of fijas) {
    const material=materialFijo(mapa);
    const unida=objetos.length>1 && mergeGeometries(objetos.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld)));
    if (unida) partes.push({geo:unida,material});
    else for (const o of objetos) partes.push({geo:o.geometry,matriz:o.matrixWorld,material});
  }
  partes.forEach((p, k) => alivianar(p.geo, 'c/' + v + '/' + k));
  plantillas.set(v,partes);
  return partes;
}
// Las geometrías GLB y los materiales fijos pertenecen a la plantilla.
// Los escalones reutilizan esas piezas. Sólo se liberan los materiales propios de la caja.
function liberarCaja(c) {
  album.soltar(c);
  c.escalones.clear();
  for(const mat of c.mats) mat.dispose();
}
function nuevaCaja(v, color) {
  const escena = new THREE.Scene();
  const g = new THREE.Group();
  const recorte = { value: new THREE.Vector4(-9, 9, -9, 9) };
  const mats = [];
  const luz=luzEstante();
  const col = new THREE.Color(PINTURA[color]), tinte = new THREE.Vector4(col.r, col.g, col.b, 0.9);
  for (const {nombre,base,geo,matriz,material} of plantilla(v)) {
    const halo = !!base?.transparent;
    const mat = material || matCaja(mapaPlano(base.map), halo, false, halo ? recorte : null, ADENTRO[nombre]);
    const m = new THREE.Mesh(geo,mat);
    if (matriz) m.applyMatrix4(matriz);
    if (nombre==='fondo') iluminarFondo(mat,luz);
    if (halo) m.renderOrder=10;
    if (mat.userData.tinte) mat.userData.tinte.value.copy(tinte);
    if (!material) mats.push(mat);
    m.updateMatrix(); m.matrixAutoUpdate=false;
    g.add(m);
  }
  escena.add(g);
  const escalones = new THREE.Group(); g.add(escalones);
  return { escena, g, v, color, luz, recorte, mats, escalones, nEsc: -1, ojo: new THREE.Vector3(), sy: 1, foto: null };
}
// Estantes abiertos. La placa vertical que antes bajaba desde cada listón
// atravesaba los productos inclinados de la fila inferior, como el alfajor.
// Dejamos el piso y el listón, con su sombra sobre el fondo real de cartón.
const piezaPiso = [], piezaListon = [];
gVariantes[0].scene.traverse((o) => {
  if (!o.isMesh) return;
  const n = nombreDe(o);
  if (n === 'piso') piezaPiso.push(o);
  if (n === 'liston') piezaListon.push(o);
});
function armarEscalones(c, alturas) {
  // alturas: y local (en la caja) de la tapa de cada escalón y z de su frente
  c.escalones.clear();
  const caja = new THREE.Box3();
  const bordes = c.luz.uListones.value.set(-1, -1);
  for (const [i, { y, z }] of alturas.entries()) {
    let alto = 0.036;
    for (const o of piezaListon) {   // el canto del escalón, como el de la caja
      o.updateWorldMatrix(true, false);
      caja.copy(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).applyMatrix4(o.matrixWorld);
      const m = new THREE.Mesh(o.geometry, materialFijo(MAT_CAJA.liston.map)); m.applyMatrix4(o.matrixWorld);
      const w = new THREE.Group(); w.add(m);
      // Los cantos internos son más bajos que el zócalo de la góndola.
      w.scale.y = .69;
      w.position.set(0, y - caja.max.y*w.scale.y, z - caja.max.z);
      alto = (caja.max.y - caja.min.y)*w.scale.y;
      c.escalones.add(w);
    }
    for (const o of piezaPiso) {   // la tapa del escalón: el piso de la caja corrido hacia atrás y levantado
      o.updateWorldMatrix(true, false);
      caja.copy(o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).applyMatrix4(o.matrixWorld);
      const m = new THREE.Mesh(o.geometry, materialFijo(MAT_CAJA.piso.map)); m.applyMatrix4(o.matrixWorld);
      const w = new THREE.Group(); w.add(m);
      const k = Math.max(0.05, (z - 0.004 - caja.min.z) / (caja.max.z - caja.min.z));
      w.scale.z = k; w.position.z = caja.min.z * (1 - k);
      w.position.y = y - CJ.z_piso_frente;   // el frente del piso queda a la altura del escalón
      c.escalones.add(w);
    }
    bordes.setComponent(i, (y - alto - CJ.z_mesa) * c.sy);
  }
}

// ---------- productos ----------
const items = new Map();   // elemento .it -> producto 3D
const escenaSuelta = new THREE.Scene();
let prensa;
const planoApoyo = new THREE.PlaneGeometry(1, 1);
function retirarItem(it) {
  it.apertura?.fin();
  it.o.removeFromParent(); it.ap.removeFromParent();
  it.ap.material.dispose();
  for (const material of it.o.userData.mats) material.dispose();
}
function nuevoItem(t) {
  const o = nuevoModelo(t);
  const ap=new THREE.Mesh(planoApoyo,sombraProducto(t));
  ap.renderOrder = 1;
  return { t, o, ap, camOjo: null };
}

// ---------- paralaje leve (mouse o inclinación del celular) ----------
const objetivo = new THREE.Vector2(), par = new THREE.Vector2();
const AMP = new THREE.Vector2(0.022, 0.012);
const quieto = () => document.documentElement.dataset.motion === 'reduced' || document.documentElement.dataset.effects === 'light';
let conMouse = false;
addEventListener('pointermove', (e) => { conMouse = e.pointerType === 'mouse'; if (conMouse) objetivo.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)); }, { passive: true });
document.addEventListener('mouseleave', () => objetivo.set(0, 0));
{
  let base = null;
  const orient = (e) => {
    if (e.beta == null) return;
    const vertical = innerHeight >= innerWidth;
    const b = vertical ? e.beta : e.gamma, gm = vertical ? e.gamma : -e.beta;
    if (!base) base = { b, gm };
    const x = THREE.MathUtils.clamp((gm - base.gm) / 20, -1, 1), y = THREE.MathUtils.clamp(-(b - base.b) / 20, -1, 1);
    if (Math.hypot(x - objetivo.x, y - objetivo.y) > .06) objetivo.set(x, y);   // el pulso de la mano no cuenta
  };
  const activar = () => {
    if (typeof DeviceOrientationEvent === 'undefined') return;
    if (typeof DeviceOrientationEvent.requestPermission === 'function')
      DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') addEventListener('deviceorientation', orient); }).catch(() => {});
    else addEventListener('deviceorientation', orient);
  };
  addEventListener('pointerdown', activar, { once: true });
}

// ---------- lectura del tablero ----------
const identidad = [1,0,0,1,0,0];
// getComputedStyle devuelve objetos vivos. Las transiciones y animaciones
// se siguen leyendo del DOM, sin volver a buscar los mismos nodos por cuadro.
const lecturas = new WeakMap();
function lectura(el) {
  let v = lecturas.get(el);
  if (!v || v.bob.parentElement!==el || v.img.parentElement!==v.bob) {
    const bob=el.querySelector('.bob'), img=bob?.querySelector('img');
    if (!img) return null;
    v={bob,img,ce:getComputedStyle(el),cb:getComputedStyle(bob),ci:getComputedStyle(img)};
    lecturas.set(el,v);
  }
  const src=v.img.getAttribute('src');
  if (src!==v.src) { v.src=src; v.tipo=tipoDe(v.img); }
  return v;
}
const matriz = (s) => {
  if (!s || s === 'none') return identidad;
  const m = s.match(/matrix\(([^)]+)\)/);
  if (m) return m[1].split(',').map(Number);
  const m3 = s.match(/matrix3d\(([^)]+)\)/);
  if (m3) { const v = m3[1].split(',').map(Number); return [v[0], v[1], v[4], v[5], v[12], v[13]]; }
  return [1, 0, 0, 1, 0, 0];
};

// La persiana 3D se dibuja en el lienzo, detrás del tablero: todo lo del tablero (rótulos, carteles de las persianas
// chicas, etiquetas) se recorta por arriba hasta el borde de abajo de la persiana, en el mismo cuadro en que baja o sube.
// El cartel de la persiana (.cierre) va encima y no se toca.
let corteTablero = null;
function taparTablero(board, ci, f) {
  const corte = ci && f > 0.003 ? ci.getBoundingClientRect().bottom + 2 : null;
  if (corte == null && corteTablero == null) return;   // abierta: no hay nada que recortar
  corteTablero = corte;                                 // cerrada o en movimiento: cada cuadro, por si el tablero cambió
  const recortes=[];
  for (const el of board.children) {
    if (el === ci || el.id === 'g3d') continue;
    if (corte == null) { el.style.clipPath = ''; continue; }
    const r = el.getBoundingClientRect(), esc = el.offsetHeight ? r.height / el.offsetHeight : 1;
    const c = (corte - r.top) / (esc || 1);
    recortes.push([el,c <= 0 ? '' : c >= el.offsetHeight + 400 ? 'polygon(0 0,0 0,0 0)' : `inset(${c.toFixed(1)}px -400px -400px -400px)`]);
  }
  for (const [el,valor] of recortes) if (el.style.clipPath!==valor) el.style.clipPath=valor;
}
const tipoDe = (img) => { const s = img.getAttribute('src') || ''; const m = s.match(/([a-z]+)\.(webp|svg|png)/); return m ? m[1] : 'caja'; };

const K = () => window.__kiosco;
const juego = document.getElementById('game');
let frames = 0, tFps = performance.now(), fps = 0, activo = false;

function proyectar(P, ojo, z) {   // punto de la pantalla (plano z=0) -> punto a la profundidad z visto desde ojo
  const f = (D - z) / D;
  return new THREE.Vector2(ojo.x + (P.x - ojo.x) * f, ojo.y + (P.y - ojo.y) * f);
}
function aPantalla(X, Y, z, ojo) {   // punto 3D -> plano de pantalla
  const f = D / (D - z);
  return new THREE.Vector2(ojo.x + (X - ojo.x) * f, ojo.y + (Y - ojo.y) * f);
}

function pase(escena, ojo, rect) {
  cam.position.set(ojo.x, ojo.y, D); cam.updateMatrixWorld();
  const n = cam.near, k = n / D;
  cam.projectionMatrix.makePerspective((rect.l - ojo.x) * k, (rect.r - ojo.x) * k, (rect.t - ojo.y) * k, (rect.b - ojo.y) * k, n, cam.far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  renderer.render(escena, cam);
}

// ---------- qué hay que dibujar ----------
// Con todo quieto sólo se mueve la calle, y alcanza con pocos cuadros. Cada cambio del tablero despierta a su
// estante el tiempo que duran las animaciones; los demás siguen siendo la foto que ya estaba hecha.
const DESPIERTO = 850, CUADRO_CALLE = 1000 / 15, CUADRO_SUAVE = 1000 / 30;
let observado = null, hasta = 0, ultimoDibujo = 0, vueltaAntes = null, persianaAntes = 0, persianaHasta = 0, faltanFotos = false, hayPista = false;
const despiertos = new WeakMap();
function despertar() { hasta = performance.now() + DESPIERTO; }
function tocar(el) {
  const t = performance.now() + DESPIERTO; despiertos.set(el, t); hasta = Math.max(hasta, t);
  const c = cajas.get(el) || cajas.get(K()?.G?.shelfEls?.[el.shelf]);
  if (c) album.soltar(c);   // lo que muestra la foto ya no vale, aunque el estante no esté a la vista
}
let ultimoNumero = 0;
const numeros = new WeakMap();
const numero = (el) => { let n = numeros.get(el); if (!n) numeros.set(el, n = ++ultimoNumero); return n; };
const cambios = new MutationObserver((lista) => {
  const G = K()?.G;
  for (const { target, type, attributeName, addedNodes, removedNodes } of lista) {
    if (type === 'childList') {
      for (const n of addedNodes) if (n.nodeType === 1) tocar(n);
      for (const n of removedNodes) { const d = n.shelf != null && G?.shelfEls?.[n.shelf]; if (d) tocar(d); else if (n.nodeType === 1) despertar(); }
      if (target !== observado) { const it = target.closest('.it,.shelf'); if (it) tocar(it); }
      continue;
    }
    const el = target.closest('.it,.shelf');
    if (!el) { despertar(); continue; }
    // La cinta mueve sus estantes y productos en cada cuadro: eso corre la foto, no la cambia.
    if (attributeName === 'style' && target === el && (el.classList.contains('cart') || (el.onbelt && !el.fly && !el.classList.contains('drag')))) continue;
    tocar(el);
  }
});
const cambiosJuego = new MutationObserver(despertar), tamTablero = new ResizeObserver(despertar);
cambiosJuego.observe(juego, { attributes: true, attributeFilter: ['class', 'style'] });
cambiosJuego.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-motion', 'data-effects', 'data-text'] });
addEventListener('resize', despertar);
document.addEventListener('visibilitychange', () => { album.vaciar(); despertar(); });
lienzo.addEventListener('webglcontextrestored', () => { album.vaciar(); fachada.invalidar(); despertar(); });
function observar(board) {
  if (observado === board) return;
  cambios.disconnect(); tamTablero.disconnect(); observado = board;
  cambios.observe(board, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'src', 'data-hueco'] });
  tamTablero.observe(board); tamTablero.observe(juego.parentElement);
  despertar();
}
const EN_ACCION = /\b(?:sel|drag|hint|match|pop|boxgone)\b/;
function enAccion(el, t) {
  if (despiertos.get(el) > t || el.fly || EN_ACCION.test(el.className)) return true;
  const it = items.get(el);
  return !!it && (it.m > 0 || !!it.apertura || !!it.vaiven);
}

// Vaivén de la vidriera: cada tanto se hamacan tres productos, y después descansan.
const VAIVEN = 2400, PAUSA = 4200;
let proximoVaiven = 0, vaivenHasta = 0;
function hamacar(t, board, G) {
  if (t < proximoVaiven) return;
  proximoVaiven = t + VAIVEN + PAUSA;
  if (ahorro || quieto() || G.over || G.sel || t < hasta || !document.getElementById('modal').classList.contains('off')) return;
  const libres = [...board.querySelectorAll('.it.grounded')].filter(el => !el.layer && items.has(el) && el.dataset.t !== 'caja' && !enAccion(el, t));
  for (let k = 0; k < 3 && libres.length; k++) {
    const [el] = libres.splice(Math.floor(Math.random() * libres.length), 1), it = items.get(el), bob = el.querySelector('.bob');
    it.vaiven = { desde: t + k * 160, hasta: t + k * 160 + VAIVEN - 400, bob };
    bob.classList.add('vivo'); vaivenHasta = t + VAIVEN;
  }
  cambios.takeRecords();
}
const IDENTIDAD = [1, 0, 0, 1, 0, 0];
function conVaiven(it, mat, t) {   // entra y sale de a poco, sin saltos
  const v = it.vaiven; if (!v) return mat;
  if (t >= v.hasta) { v.bob.classList.remove('vivo'); it.vaiven = null; return IDENTIDAD; }
  const k = THREE.MathUtils.smoothstep(t, v.desde, v.desde + 420) * (1 - THREE.MathUtils.smoothstep(t, v.hasta - 420, v.hasta));
  return mat.map((x, i) => IDENTIDAD[i] + (x - IDENTIDAD[i]) * k);
}
// Todo lo que define cómo se ve un estante en este cuadro. Si se repite, no hace falta volver a dibujarlo.
function firmar(c) {
  const n = [c.cuenta, c.luz.uDestino.value, c.luz.uApertura.value], x = (v) => n.push(Math.round(v * 2e4));
  for (const b of c.luz.uBultos.value) { x(b.x); x(b.y); x(b.z); x(b.w); }
  for (const o of c.escena.children) {
    if (!o.visible || o === c.g) continue;
    n.push(o.id); x(o.position.x - c.g.position.x); x(o.position.y); x(o.position.z); x(o.rotation.x); x(o.rotation.y); x(o.rotation.z); x(o.scale.x); x(o.scale.y); x(o.scale.z);
    const m = o.userData.mats?.[0];
    if (m) { x(m.opacity); x(m.userData.tono.value.x); x(m.userData.tono.value.y); n.push(!!o.userData.contorno[0]?.visible); }
    else if (o.material) { x(o.material.opacity); x(o.material.userData.base?.value.z || 0); }
  }
  return n.join();
}
let sitioAntes = '', clavePintada = '', persianaPintada = 0, bandejaQuieta = false, sueltosAntes = [];
const pintados = new Map();   // qué se ve ahora de cada estante
function zonaCambiada(orden, sueltos, { ox, oy, cw, ch, gw, gh, geo, todo }) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const sumar = (r, m) => { x0 = Math.min(x0, ox + r.x - m); y0 = Math.min(y0, oy + r.y - m); x1 = Math.max(x1, ox + r.x + r.w + m); y1 = Math.max(y1, oy + r.y + r.h + m); };
  const ahora = new Set(orden);
  for (const [c, p] of pintados) if (!ahora.has(c)) { sumar(p.r, p.r.h * .3); pintados.delete(c); }
  for (const c of orden) {
    const p = pintados.get(c), foto = c.fresca ? c.foto : null;
    if (p && foto && p.foto === foto && p.r.x === c.r.x && p.r.y === c.r.y) continue;
    if (p) sumar(p.r, p.r.h * .3);
    sumar(c.r, c.r.h * .3); pintados.set(c, { foto, r: c.r });
  }
  const zonas = sueltos.filter(it => it.o.visible).map(it => it.zona);
  for (const z of [...zonas, ...sueltosAntes]) sumar(z, 0);
  sueltosAntes = zonas;
  if (todo) return null;
  if (geo.altoPrensa && x0 < Infinity) { x0 = Math.min(x0, ox); x1 = Math.max(x1, ox + cw); y1 = Math.max(y1, oy + ch); }   // la correa de la rotativa corre con sus estantes
  x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2); x1 = Math.min(gw, Math.ceil(x1) + 2); y1 = Math.min(gh, Math.ceil(y1) + 2);
  return { x: x0, y: y0, w: Math.max(0, x1 - x0) && y1 > y0 ? x1 - x0 : 0, h: Math.max(0, y1 - y0) };
}
const album = crearAlbum(renderer, cam), fachada = crearFachada(renderer);
// Ahorro: la calle queda quieta, como foto. Empieza así sin placa de video, y se prende solo si el aparato no llega.
let ahorro = sinPlaca;
const estiloJuego = document.createElement('style');
estiloJuego.textContent = 'html.g3d #board .it:not(.hint) .bob:not(.vivo){animation:none}';
document.head.append(estiloJuego);

// Sólo se aligera la luz de la calle. El tablero conserva sus píxeles,
// su frecuencia de dibujo y todas las pistas de interacción.
let seguidoAntes=false, anterior=0, tiempo=0, muestras=0, lentas=0, rapidas=0, detalle=1;
function detalleCalle(t,seguido) {
  const dt=t-anterior; anterior=t;
  // La velocidad se mide sólo mientras se pide un cuadro por refresco.
  if (ahorro || !seguido || !seguidoAntes || dt>500 || dt<=0) { seguidoAntes=seguido; return; }
  tiempo+=dt; muestras++;
  if (tiempo>=1000) {
    const hz=muestras*1000/tiempo;
    lentas=hz<43 ? lentas+1 : 0;
    rapidas=hz>54 ? rapidas+1 : 0;
    if (lentas>=2) detalle=0;
    if (lentas>=3) ahorro=true;
    if (rapidas>=6) detalle=1;
    tiempo=muestras=0;
  }
  const u=FR.U.uDetalle;
  u.value+=THREE.MathUtils.clamp(detalle-u.value,-dt/600,dt/600);
}

// Un breve cambio de perspectiva hacia el estante vendido. El plano
// frontal permanece fijo en pantalla y conserva las coordenadas táctiles.
let gesto=null;
function acento(game,i,racha){
  gesto=game&&!ahorro&&!quieto()?{game,i,racha,inicio:performance.now()}:null;
}
function perspectiva(t,G,cw,ch,par){
  if(!gesto)return;
  const {game,i,racha,inicio}=gesto;
  const u=Math.max(0,t-inicio)/(i<0?740:510);
  if(game!==G||quieto()||u>=1||G.sel?.classList.contains('drag')){gesto=null;return;}
  const d=G.shelfEls[i], r=G.geo;
  const x=d?((parseFloat(d.style.left)||0)+(d.corrida||0)+r.shelfW/2)/cw-.5:0;
  const y=d?((parseFloat(d.style.top)||0)+r.shelfH/2)/ch-.5:-.24;
  const peso=6.75*u*(1-u)**2*(.64+.12*racha);
  par.x+=x*.053*peso;
  par.y+=(.014-y*.032)*peso;
}

const puntero=new THREE.Vector2();
const tamLienzo = new THREE.Vector2(), destinoPar = new THREE.Vector2();
// En el modo sin fachada el lienzo sólo cubre el tablero. Allí se conserva
// la caja de la interfaz, igual que sin WebGL o mientras se cargan las texturas.
let bandeja=null;
if(FR) crearBandeja(nuevoModelo).then(b=>{bandeja=b;despertar();})
  .catch(e=>console.warn('Kiosco: se conserva la bandeja 2D',e));
function enviar(g,i,foto,animacion,el){
  bandeja?.vender(g,i,foto,animacion,items.get(el)?.salidaCaja);
}
function cuadro(t) {
  requestAnimationFrame(cuadro);
  const k0 = K(), G = k0 && k0.G, board = document.getElementById('board');
  if (!G || juego.classList.contains('off')) { bandeja?.vaciar(); return; }
  if (!G.geo || !G.shelfEls || !board || document.hidden) return;
  observar(board);
  const padre = FR ? juego : board;
  if (lienzo.parentNode !== padre) padre.prepend(lienzo);
  if (!activo) { document.documentElement.classList.add('g3d'); if (FR) document.documentElement.classList.add('frente'); activo = true; K().relayout(); }
  const cw = board.clientWidth, ch = board.clientHeight;
  if (!cw || !ch) return;
  const br = board.getBoundingClientRect(), Z = br.width / cw || 1;
  // con el frente, el lienzo cubre toda la pantalla de la app (aunque la pantalla de juego sea más angosta)
  const app = juego.parentElement, ar = FR ? app.getBoundingClientRect() : null;
  const gw = FR ? Math.round(ar.width / Z) : cw, gh = FR ? Math.round(ar.height / Z) : ch;
  let ox = 0, oy = 0;
  if (FR) {
    const gr = juego.getBoundingClientRect();
    ox = (br.left - ar.left) / Z; oy = (br.top - ar.top) / Z;
    const l = (ar.left - gr.left) / Z - juego.clientLeft + 'px', tp = (ar.top - gr.top) / Z - juego.clientTop + 'px';
    if (lienzo.style.left !== l) lienzo.style.left = l;
    if (lienzo.style.top !== tp) lienzo.style.top = tp;
    lienzo.style.width = gw + 'px'; lienzo.style.height = gh + 'px';
  }
  const pr = Math.min(2, (devicePixelRatio || 1) * Z);
  const sz = renderer.getSize(tamLienzo);
  const nuevoTam = renderer.getPixelRatio()!==pr || sz.x!==gw || sz.y!==gh;

  // ¿Hace falta este cuadro?
  const sinMovimiento = quieto();
  const cierre = board.querySelector('.cierre');
  let fPers = 0;
  if (FR && cierre && cierre.offsetHeight) fPers = THREE.MathUtils.clamp(1 + matriz(getComputedStyle(cierre).transform)[5] / cierre.offsetHeight, 0, 1);
  if (fPers !== persianaAntes) { persianaAntes = fPers; persianaHasta = t + 300; }
  destinoPar.set(objetivo.x * AMP.x, objetivo.y * AMP.y);
  const corrida = !ahorro && !sinMovimiento && puntero.distanceTo(destinoPar) > 3e-4;
  if (!sinMovimiento) hamacar(t, board, G);
  const conBandeja = G.box && (G.mode==='av'||G.mode==='dia');
  const elBandeja = conBandeja ? juego.querySelector('.caja.final') || juego.querySelector('.caja') : null;
  const vuelta = G.nb ? G.off : null;
  // dónde está cada cosa en la pantalla: si algo se corre, hay que repintar todo
  const rb = elBandeja && !elBandeja.hidden ? elBandeja.getBoundingClientRect() : null;
  const sitio = [ox, oy, cw, ch, Z, rb ? [rb.x, rb.y, rb.width, rb.height].map(Math.round) : ''].join();
  const corrido = sitio !== sitioAntes;
  const seguido = nuevoTam || corrido || t < hasta || t < persianaHasta || vuelta !== vueltaAntes || faltanFotos || hayPista || !!gesto || (ahorro && fachada.falta(t)) || !!G.cuenta || !!G.lock?.size ||
    !!G.sel?.classList.contains('drag') || (corrida && conMouse) || !!(bandeja && conBandeja && bandeja.activa(G, elBandeja, t));
  const espera = seguido ? 0 : corrida || t < vaivenHasta ? CUADRO_SUAVE : sinMovimiento || ahorro ? Infinity : CUADRO_CALLE;
  if (t - ultimoDibujo < espera - 4) return;
  const dtDibujo = Math.min(100, t - ultimoDibujo);
  ultimoDibujo = t; vueltaAntes = vuelta; sitioAntes = sitio;
  if (nuevoTam) renderer.setDrawingBufferSize(gw,gh,pr);

  const geo = G.geo, kw = W0 / geo.shelfW;           // unidades de maqueta por px del tablero
  const rect = { l: 0, r: cw * kw, t: 0, b: -ch * kw };
  LOD.value = Math.max(0, Math.log2((W0 / 0.0004) / (geo.shelfW * pr)));
  // paralaje
  if (!sinMovimiento && !ahorro) puntero.lerp(destinoPar, 1 - Math.exp(-dtDibujo / 270)); else puntero.set(0, 0);
  perspectiva(t,G,cw,ch,par.copy(puntero));

  album.medir({ ox, oy, cw, ch, gh, pr, kw, geo, sinMovimiento });

  // --- cubículos ---
  const vivos = new Set();
  let minX = Infinity, maxX = -Infinity, piso = -Infinity;
  const lista = [];
  // La pieza sigue en la mano aunque el pliego de origen complete una vuelta.
  const enMano = G.sel?.classList.contains('drag') ? Number(G.sel.shelf) : -1;
  G.shelfEls.forEach((d, i) => {
    const r = { x: (parseFloat(d.style.left) || 0) + (d.corrida || 0), y: parseFloat(d.style.top) || 0, w: parseFloat(d.style.width) || geo.shelfW, h: parseFloat(d.style.height) || geo.shelfH };
    const cart = d.classList.contains('cart');
    if (i !== enMano && (r.x + r.w < -40 || r.x > cw + 40)) return;
    // la caja más parecida en alto; lo que falta se estira apenas
    const Ht = r.h * kw;
    let v = 0, mejor = Infinity;
    EXTRAS.forEach((e, j) => { const err = Math.abs(Math.log((H0 + e) / Ht)); if (err < mejor) { mejor = err; v = j; } });
    const color = colorDe(i, cart);
    let c = cajas.get(d);
    if (!c || c.v !== v || c.color !== color) { if (c) liberarCaja(c); c = nuevaCaja(v, color); cajas.set(d, c); }
    vivos.add(d);
    const e = EXTRAS[v], sy = Ht / (H0 + e);
    c.sy = sy;
    c.g.scale.set(1, sy, 1);
    c.g.position.set(r.x * kw - CJ.xl, -(r.y + r.h) * kw - CJ.z_mesa * sy, 0);
    c.ojo.set(c.g.position.x, c.g.position.y + sy * e, D);   // de frente: así la foto sirve en cualquier momento
    const gx = geo.gx / 2 * kw, gy = geo.gy / 2 * kw;
    c.recorte.value.set(r.x * kw - gx, (r.x + r.w) * kw + gx, -(r.y + r.h) * kw - gy, -r.y * kw + gy);
    c.r = r; c.i = i;
    c.luz.uMarco.value.set(r.x*kw,-(r.y+r.h)*kw,r.w*kw,r.h*kw);
    c.slot=d.dataset.hueco==null ? -1 : Number(d.dataset.hueco);
    c.luz.uDestino.value = c.slot<0 ? -2 : (geo.pad+(c.slot+.5+(1-c.slot)*.047)*geo.iw)*kw;
    // escalones de las filas de atrás
    const capas = 0;   // Nuestra regla: sólo asoma la primera fila de atrás, a oscuras, sobre el mismo piso.
    if (c.nEsc !== capas || c.hEsc !== geo.ih || c.syEsc !== sy) {
      const alt = [];
      for (let l = 1; l <= capas; l++) {
        const base = r.h - geo.plank + 1, yPx = base - geo.ih * (1 + (l - 1) * geo.peek);    // relativo al estante
        const z = Z_ATRAS[l];
        const Ys = -(r.y + yPx) * kw, Y = c.ojo.y + (Ys - c.ojo.y) * (D - z) / D;
        alt.push({ y: (Y - c.g.position.y) / sy, z: frenteListon(l) });
      }
      armarEscalones(c, alt); c.nEsc = capas; c.hEsc = geo.ih; c.syEsc = sy;
    }
    if (!cart) { minX = Math.min(minX, r.x); maxX = Math.max(maxX, r.x + r.w); }
    piso = Math.max(piso, r.y + r.h);
    // la luz que entra por debajo de la persiana sólo pasa por una fila a la vez
    const borde = ch * fPers, margen = .06 / kw;
    c.rayo = !ahorro && !sinMovimiento && fPers >= .012 && fPers <= .99 && borde > r.y - margen && borde < r.y + r.h + margen;
    c.luz.uApertura.value = c.rayo ? -ch * kw * fPers : 10;
    c.activo = c.rayo || c.slot >= 0 || despiertos.get(d) > t;
    c.cuenta = 0;
    lista.push(c);
  });
  for (const [d,c] of cajas) if (!vivos.has(d) && !d.isConnected) { liberarCaja(c); cajas.delete(d); }

  // --- productos ---
  const sueltos = [], tFrame=t;
  const objetivoValido=lista.find(o=>o.slot>=0 && o.slot<3);
  const vistos = new Set();
  // Primero, a quién le toca: un producto en movimiento despierta a todo su estante.
  const fichas = [...board.querySelectorAll('.it')];
  hayPista = false;
  for (const el of fichas) {
    const c = G.shelfEls[el.shelf] && cajas.get(G.shelfEls[el.shelf]);
    if (!c) continue;
    c.cuenta = c.cuenta * 31 + (numero(el) * 5 + (el.layer || 0)) * 5 + (el.slot || 0) + 1 | 0;
    if (enAccion(el, t)) { c.activo = true; if (el.classList.contains('hint')) hayPista = true; }
  }
  for (const c of lista) {
    c.fresca = !c.activo && album.vale(c);
    if (!c.fresca) for (const sombra of c.luz.uBultos.value) sombra.z = 0;
  }
  fichas.forEach((el) => {
    const i = el.shelf, c = G.shelfEls[i] && cajas.get(G.shelfEls[i]);
    if (c?.fresca && vivos.has(G.shelfEls[i]) && items.has(el)) { vistos.add(el); return; }   // ya está en la foto
    const v = lectura(el);
    if (!v || c == null || !vivos.has(G.shelfEls[i])) {   // su estante no se ve (pliego fuera de la pantalla)
      const viejo = items.get(el); if (viejo) { viejo.o.visible = false; viejo.ap.visible = false; vistos.add(el); }
      return;
    }
    const capa = Math.min(el.layer || 0, 3);
    vistos.add(el);
    const t = v.tipo;
    let it = items.get(el);
    if (!it || it.t !== t) {
      const paquete=it?.t==='envuelto' && el.it?.wasW && !sinMovimiento && capa===0 ? it.o.userData.tam : null;
      if (it) retirarItem(it);
      it=nuevoItem(t); items.set(el,it);
      if (paquete) abrirFicha(it,tFrame,PROD.envuelto.map,paquete);
    }
    const romper=t==='caja' && el.classList.contains('boxgone');
    if (romper && !it.abierta) {
      it.abierta=true;
      if (!sinMovimiento) abrirFicha(it,tFrame,PROD.caja.map);
    }
    if (capa >= 2) { it.o.visible = it.ap.visible = false; return; }
    const {ce,cb,ci} = v;
    let op = el.style.visibility==='hidden' ? 0 : (+ce.opacity) * (+cb.opacity) * (+ci.opacity);
    const transform = ce.transform;
    if (v.transform!==transform) { v.transform=transform; v.mat=matriz(transform); }
    const bobTransform=cb.transform;
    if (v.bobTransform!==bobTransform) { v.bobTransform=bobTransform; v.bobMat=matriz(bobTransform); }
    const [a,b,cc,dd,e,f]=v.mat, [a2,b2,c2,d2,e2,f2]=conVaiven(it,v.bobMat,tFrame);
    // Las medidas CSS tienen fracciones de píxel que offsetWidth/Height redondean.
    const {vw,ih}=geo;
    // pie del producto en el tablero (las transformaciones giran alrededor del pie: 50% 100%)
    const px = vw / 2 + e + a * e2 + cc * f2, py = ih + f + b * e2 + dd * f2;
    const La = a * a2 + cc * b2, Lb = b * a2 + dd * b2, Lc = a * c2 + cc * d2, Ld = b * c2 + dd * d2;
    const sx = Math.hypot(La, Lb), syy = (La * Ld - Lb * Lc) / (sx || 1), rot = Math.atan2(Lb, La);
    // lugar de reposo en el tablero (el mismo cálculo que el juego)
    const r = c.r, s = Number(el.slot || 0), l = Math.min(capa, 2);
    const rx = r.x + geo.pad + s * geo.iw - (geo.vw - geo.iw) / 2 + geo.vw / 2 + (l ? geo.iw * .06 : 0), base = r.y + r.h - geo.plank + 1;
    const ry = l === 0 ? base : base - geo.fondo;
    const sc0 = l === 0 ? 1 : 1 - geo.fondo / geo.ih - .02;
    // reposo en 3D: frente sobre el piso del cubículo; atrás sobre su escalón
    // Acercamos las piezas al canto cuando hay otro estante encima.
    // La última fila debe dejar sitio para el volumen del dorso.
    const z0 = l < c.nEsc ? (l ? -.075 : -.048) : l ? -.118 : -.05, ojo = c.ojo;
    const Pr = proyectar(new THREE.Vector2(rx * kw, -ry * kw), ojo, z0);
    const borde = l ? frenteListon(l) : 0;
    const desnivel = (CJ.z_piso_fondo-CJ.z_piso_frente)/(CJ.y_fondo+borde);
    if (l === 0 || !c.nEsc) Pr.y = c.g.position.y + c.sy * pisoY(-z0);
    else Pr.y += c.sy * desnivel * (borde-z0);
    const dx = (px - rx) * kw, dy = -(py - ry) * kw, fz = (D - z0) / D;
    const lejos = Math.hypot(px - rx, py - ry) / geo.ih;
    const arrastre = el.classList.contains('drag');
    const pesado=t==='sifon'||t==='damajuana'||t==='pava';
    const dt = Math.min(64,Math.max(1,tFrame-(it.ultimo ?? tFrame-16)));
    it.ultimo=tFrame;
    const venta=el.classList.contains('match'), salida=el.classList.contains('pop');
    if (venta && !it.trio) it.trio=tFrame;
    if (!venta && !salida) it.trio=0;
    if (!arrastre && it.tomado && !el.classList.contains('sel')) it.entrega=tFrame;
    it.tomado=arrastre;
    if (it.nivel>l) it.avance=tFrame;
    it.nivel=l;
    const paso=THREE.MathUtils.clamp((tFrame-(it.avance??-1000))/300,0,1);
    const ventaT=sinMovimiento || !it.trio ? 0 : THREE.MathUtils.smoothstep(tFrame-it.trio,0,190);
    const plegar=salida && !sinMovimiento ? 1-Math.min(1,op) : 0;
    const lado=1-Number(s);
    const vel=arrastre ? THREE.MathUtils.clamp((px-(it.px??px))*16/(geo.iw*dt),-.65,.65) : 0;
    it.px=px;
    const deseado=arrastre ? .07 + vel*.43 : 0;
    it.giro=sinMovimiento ? 0 : THREE.MathUtils.lerp(it.giro||0,deseado,1-Math.exp(-dt/(pesado?108:63)));
    const tactil=arrastre && el.dataset.puntero==='touch';
    // Levantar la ficha sobre el dedo y acompañar su descenso al soltar.
    const alturaDedo=tactil ? Math.min(geo.ih*.68,32/Z)*kw : 0;
    it.alza=sinMovimiento ? alturaDedo : THREE.MathUtils.lerp(it.alza||0,alturaDedo,1-Math.exp(-dt/45));
    const alza=it.alza;
    const arco=sinMovimiento ? 0 : Math.sin(paso*Math.PI)*.017;
    const entrega=(tFrame-(it.entrega??-1000))-(pesado?194:170);
    const asiento=sinMovimiento || arrastre || entrega<0 || entrega>194 ? 0 : Math.sin(entrega/194*Math.PI*2)*Math.exp(-entrega/110);
    const kVenta=ventaT*(1-plegar);
    const inclinar=it.giro + lado*(kVenta*.074+plegar*.53);
    it.ampliar=arrastre || el.classList.contains('sel') || !!it.entrega && entrega<180;
    const eleva=arco+alza + kVenta*.009;
    const junta=lado*geo.iw*kw*(.07*kVenta+plegar*.55);
    let m = THREE.MathUtils.smoothstep(lejos, 0.12, 0.45);
    if (el.classList.contains('pop') || el.classList.contains('boxgone')) m = Math.min(m, 0.0);
    it.m = (it.m == null ? m : THREE.MathUtils.lerp(it.m, m, 1-Math.exp(-dt/39)));
    if (arrastre) it.m = Math.max(it.m, 0.8);
    if (it.m<.001) it.m=0;
    const u = l === 0 ? 1 : sc0 * (D - z0) / (D - Z_FRENTE);   // tamaño de reposo (los de atrás, como en el tablero)
    const kx = sx / sc0, ky = syy / sc0;
    const ajusteX = (1 - s) * geo.iw * kw * .047 * fz;
    let X = Pr.x + dx * fz + ajusteX * (1 - it.m) + junta, Y = Pr.y + dy * fz + eleva, Zp = z0;
    if (it.m > 0.001) {
      // sale del cubículo: va por delante de las cajas, visto desde el estante que tiene más cerca
      const Q = aPantalla(X, Y, z0, ojo);
      // El pie de origen puede cambiar de altura al pasar a un pliego.
      if (arrastre) Q.y = -py*kw + alza;
      let ojoS = ojo;
      if (it.m > 0.01) {
        let mejor = null, dm = Infinity;
        for (const o of lista) { const dd2 = (o.r.x + o.r.w / 2 - px) ** 2 + (o.r.y + o.r.h / 2 - py) ** 2; if (dd2 < dm) { dm = dd2; mejor = o; } }
        if (!it.camOjo) it.camOjo = ojo.clone();
        it.camOjo.lerp(mejor ? mejor.ojo : ojo, 0.2);
        ojoS = it.camOjo.clone().lerp(ojo, 1 - it.m);
      }
      Zp = THREE.MathUtils.lerp(z0, ALZA, it.m);
      const P = proyectar(Q, ojoS, Zp); X = P.x; Y = P.y;
      it.ojoS = ojoS;
      sueltos.push(it);
      it.zona = { x: px - geo.iw * 1.4, y: py - alza / kw - geo.ih * 1.9, w: geo.iw * 2.8, h: geo.ih * 2.5 };
      if (it.o.parent !== escenaSuelta) escenaSuelta.add(it.o);
    } else {
      it.camOjo = null;
      if (it.o.parent !== c.escena) c.escena.add(it.o);
    }
    const kz = (D - Zp) / (D - z0);
    it.o.position.set(X, Y, Zp);
    it.o.rotation.set(-asiento*.048, inclinar, -rot - it.giro*.16 - lado*kVenta*.066);
    // La boca de cada estante tiene dos paredes y una tapa de cartón.
    // Reservar el margen también en el último escalón de las cajas altas.
    const tam = it.o.userData.tam;
    // El piso de la caja 3D no siempre coincide con el pie de la ficha 2D.
    const pie = -(ojo.y + (Pr.y - ojo.y) / fz) / kw;
    const techo = r.y + (l ? .18 : .205) * geo.iw;
    const escalon = ry - geo.ih + .11 * geo.iw;
    const limite = l < c.nEsc ? Math.max(techo, escalon) : techo;
    const util = Math.max(.2 * geo.iw, pie - limite);
    let PG = Math.min(2.15, geo.iw * kw * .89 / tam.x, util * kw * fz / (tam.y * u));
    // Si la mitad posterior de la pieza pasa por detrás del listón,
    // limitar la altura por la línea de visión hasta su borde inferior.
    if (l < c.nEsc) {
      const bordeZ = frenteListon(l+1);
      if (z0 - .5*tam.z*u*PG < bordeZ) {
        const bordeY = c.luz.uMarco.value.y + c.luz.uListones.value.getComponent(l) - .002;
        const rayo = (ojo.y - bordeY)/(D - bordeZ);
        const libre = ojo.y - Pr.y - rayo*(D - z0);
        PG = Math.min(PG, Math.max(.2 * geo.iw * kw, libre)/(u*(tam.y + .5*tam.z*rayo)));
      }
    }
    it.o.scale.set(Math.max(1e-4, kx * u * kz * PG), Math.max(1e-4, ky * u * kz * PG), Math.max(1e-4, kx * u * kz * PG));
    it.o.scale.x*=1+asiento*.071-kVenta*.06;
    it.o.scale.y*=1-asiento*.112;
    // Conservar el centro 3D del producto del medio en el instante de vender.
    if (venta && s===1 && !l && FR) {
      const Q=aPantalla(X,Y+tam.y*it.o.scale.y*.5,Zp,ojo);
      it.salidaCaja={x:ox+Q.x/kw,y:oy-Q.y/kw,escala:it.o.scale.y/(kw*fz)};
    }
    if (it.apertura) op*=it.apertura.paso(tFrame,sinMovimiento);
    else if (romper) op=0;
    it.o.visible=op>.01;
    const [bri, sat] = BRILLO[l];
    for (const mt of it.o.userData.mats) {
      mt.userData.tono.value.set(bri*(1+.13*kVenta+.08*it.m)*(sinMovimiento ? 1 : .68+.32*paso), sat);
      const tr = op < 0.995;
      if (mt.transparent !== tr) { mt.transparent = tr; mt.needsUpdate = true; }
      mt.opacity = op;
    }
    const brilla = el.classList.contains('sel') || arrastre;
    for (const ct of it.o.userData.contorno) ct.visible = brilla && op > 0.5;
    // La silueta y el apoyo se proyectan en el hueco real que resolvió el tablero.
    const destino = arrastre ? objetivoValido : null;
    const balda = destino || c, flotando = arrastre || it.m > .025;
    const hueco = destino ? destino.slot : Number(s);
    let apoyoX=Pr.x+ajusteX, apoyoY=Pr.y;
    if (destino) {
      const centro = (destino.r.x + geo.pad + (hueco + .5 + (1-hueco)*.047)*geo.iw)*kw;
      const objetivoX=destino.ojo.x+(centro-destino.ojo.x)*fz;
      // Sólo se acerca la sombra. La pieza se mantiene bajo el puntero.
      apoyoX=objetivoX+THREE.MathUtils.clamp((px*kw-centro)*.18,-.013,.013);
      apoyoY=destino.g.position.y+destino.sy*pisoY(-z0);
    }
    const vuelo = arrastre ? 1 : Math.max(it.m,THREE.MathUtils.clamp((Y-Pr.y)/.12,0,1));
    const factor = destino ? .94 : arrastre ? 0 : 1-it.m;
    it.ap.material.opacity = (destino ? .62 : .84) * op * factor * (l ? .68 : 1);
    it.ap.visible = it.ap.material.opacity > .01;
    if (it.ap.parent !== balda.escena) balda.escena.add(it.ap);
    const planta=it.ap.material.userData.base.value;
    planta.z=vuelo;
    const pendiente=balda.sy*desnivel;
    it.ap.rotation.x=-Math.PI/2+Math.atan(pendiente);
    const centroPie=t==='sifon' ? .009*u*PG : 0;
    it.ap.position.set(apoyoX+centroPie+.006*vuelo,apoyoY+.0045,z0-.003);
    it.ap.scale.set(Math.min(.192,tam.x*u*PG*(1.55+.38*vuelo)), Math.min(.15,Math.max(tam.z,.05)*u*PG + .045) + vuelo*.02, 1);
    if (op>.01 && (!flotando || destino || it.m<.7) && !el.classList.contains('pop')) {
      const bulto=balda.luz.uBultos.value[l*3+hueco];
      const tamS=u*PG*(destino ? 1.06 : 1-it.m*.6)*op;
      bulto.set(apoyoX-balda.r.x*kw,apoyoY+(balda.r.y+balda.r.h)*kw,tam.x*tamS,tam.y*tamS);
    }
  });
  for (const [el, it] of items) if (!vistos.has(el)) { retirarItem(it); items.delete(el); }

  // --- fotos ---
  renderer.setClearColor(0x000000, 0);
  const orden = lista.slice().sort((p, q2) => (q2.r.y - p.r.y));   // de abajo hacia arriba
  // Las fotos nuevas se sacan de a pocas por cuadro. Hasta que le toca, el estante se dibuja en 3D.
  let cupo = 6; faltanFotos = false;
  const conApertura = new Set();
  for (const [el, it] of items) if (it.apertura) conApertura.add(cajas.get(G.shelfEls[el.shelf]));
  for (const c of orden) if (c.activo) {
    const firma = c.rayo || conApertura.has(c) ? '' : firmar(c);
    if (firma && firma === c.firma) {
      if (!album.vale(c) || c.foto.firma !== firma) { album.sacar(c, pase); if (c.foto) c.foto.firma = firma; }
      c.fresca = true;
    } else album.soltar(c);
    c.firma = firma;
  }
  for (const c of orden) if (!c.fresca && !c.activo) {
    if (cupo-- > 0) { album.sacar(c, pase); c.fresca = true; } else faltanFotos = true;
  }
  for (const c of orden) if (c.fresca && !c.foto) { c.fresca = false; faltanFotos = true; }   // el álbum se agrandó y hay que repetirla

  // --- dibujo ---
  const barrio = G.mode==='av' ? Math.floor((G.n-1)/10) : -1;
  clavePintada = [barrio,gw,gh,pr,ox,oy,cw,ch].join();
  // Sin placa se conserva la imagen anterior y se repinta sólo la zona que cambió.
  const zona = sinPlaca && FR ? zonaCambiada(orden, sueltos, { ox, oy, cw, ch, gw, gh, geo,
    todo: nuevoTam || corrido || fPers > 0.003 || persianaPintada > 0.003 || !!(bandeja && conBandeja && (bandeja.activa(G, elBandeja, t) || !bandejaQuieta)) || !fachada.lista(clavePintada, t) }) : null;
  persianaPintada = fPers;
  bandejaQuieta = !(bandeja && conBandeja && bandeja.activa(G, elBandeja, t));
  if (zona && !zona.w) { taparTablero(board, cierre, fPers); cambios.takeRecords(); return; }
  const tijera = (x, y, w, h, siempre) => {   // recorta en px de la pantalla del juego, con y hacia abajo
    if (!zona) { renderer.setScissor(x, gh - y - h, w, h); renderer.setScissorTest(siempre); return; }
    const x0 = Math.max(x, zona.x), y0 = Math.max(y, zona.y), x1 = Math.min(x + w, zona.x + zona.w), y1 = Math.min(y + h, zona.y + zona.h);
    renderer.setScissor(x0, gh - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0)); renderer.setScissorTest(true);
  };
  renderer.setViewport(0, 0, gw, gh); tijera(0, 0, gw, gh, false);
  renderer.clear(true, true, true);
  if (FR) {
    // El fondo, las fichas y las áreas táctiles comparten la abertura
    // medida. Mantener el encuadre cuando desaparece una fila o se mueve
    // un pliego de la rotativa. El margen deja libres las luces y el zócalo.
    const [a0,b0,a1,b1]=FR.boca;
    // La fachada conserva sus proporciones. Lo que crece con las filas es el tramo de las columnas.
    const sx = cw * 1.044 / (a1-a0), sy = sx;
    FR.estirar(ch*1.04/sx - (b1-b0));
    const ex = (a0+a1)/2 + (gw/2 - ox - cw/2)/sx;
    const ey = b0 + (oy + ch*1.015 - gh/2)/sy;
    const vista = {l:ex-gw/(2*sx),r:ex+gw/(2*sx),t:ey+gh/(2*sy),b:ey-gh/(2*sy)};
    const sv=sy;
    const Dc = gh / sv / (2 * Math.tan(THREE.MathUtils.degToRad(camF.fov / 2)));
    const kp = sinMovimiento ? 0 : 0.028 * Dc;
    const px = ex + (par.x / AMP.x) * kp, py = ey + (par.y / AMP.y) * kp * 0.6;
    camF.position.set(px, py, Dc); camF.updateMatrixWorld();
    const n = camF.near, k = n / Dc;
    camF.projectionMatrix.makePerspective((vista.l - px) * k, (vista.r - px) * k, (vista.t - py) * k, (vista.b - py) * k, n, camF.far);
    camF.projectionMatrixInverse.copy(camF.projectionMatrix).invert();
    detalleCalle(t, seguido);
    FR.U.uT.value = t / 1000; FR.U.uQuieto.value = sinMovimiento || ahorro ? 1 : 0;
    FR.U.uNube.value = sinMovimiento || ahorro ? -40 : ((t / 1000) * 0.35) % 60 - 30;
    FR.barrio(barrio);
    FR.encuadrarCalle(vista,ar);
    if (ahorro) { fachada.dibujar(clavePintada, t, FR.escena, camF); renderer.setViewport(0, 0, gw, gh); tijera(0, 0, gw, gh, false); }
    else renderer.render(FR.escena, camF);
    // persiana del juego: cuánto bajó (la del DOM no se ve; da el tiempo, el rebote y los sonidos)
    FR.persiana(fPers);
    taparTablero(board, cierre, fPers);
    cambios.takeRecords();   // recortar no cambia ninguna foto
    renderer.setViewport(ox, gh - oy - ch, cw, ch); tijera(ox, oy, cw, ch, true);
  }
  if (!FR && lista.length && minX < Infinity) {
    const cx = (minX + maxX) / 2 * kw;
    entorno.position.set(cx - CX, -piso * kw - CJ.z_mesa, 0);
    LUZ_MESA.value.set(cx, (maxX - minX) / 2 * kw + 0.03, 0.32);
    pase(escenaFondo, new THREE.Vector3(entorno.position.x + par.x, entorno.position.y + par.y, D), rect);
  }
  album.pegar(orden.filter(c => c.fresca));
  for (const c of orden) if (!c.fresca) {
    if (ahorro && FR) {   // sólo la zona del estante
      const m = c.r.h * .3, x0 = Math.max(0, c.r.x - m), x1 = Math.min(cw, c.r.x + c.r.w + m), y0 = Math.max(0, c.r.y - m), y1 = Math.min(ch, c.r.y + c.r.h + m);
      tijera(ox + x0, oy + y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0), true);
    }
    renderer.clearDepth(); pase(c.escena, c.ojo, rect);
  }
  if (ahorro && FR) tijera(ox, oy, cw, ch, true);
  if (G.nb && geo.altoPrensa) {
    prensa ??= crearRotativa();
    prensa(renderer,G,cw,ch,sinMovimiento);
  }
  if (sueltos.length) {
    const vis = sueltos.map((o) => o.o.visible);
    sueltos.forEach((it, k) => {
      if (!vis[k]) return;
      renderer.clearDepth();
      sueltos.forEach((o, j) => { o.o.visible = j === k; });
      // La pieza en la mano puede sobresalir del tablero. La rotativa conserva el recorte.
      if (FR && it.ampliar) {
        renderer.setViewport(0,0,gw,gh); tijera(0,0,gw,gh,false);
        pase(escenaSuelta, it.ojoS, {l:-ox*kw,r:(gw-ox)*kw,t:oy*kw,b:(oy-gh)*kw});
        renderer.setViewport(ox,gh-oy-ch,cw,ch); tijera(ox,oy,cw,ch,true);
      } else pase(escenaSuelta, it.ojoS, rect);
    });
    sueltos.forEach((o, j) => { o.o.visible = vis[j]; });
  }
  if (FR) {
    renderer.setViewport(0, 0, gw, gh); tijera(0, 0, gw, gh, false);
    if (fPers > 0.003) { renderer.clearDepth(); renderer.render(FR.escenaPersiana, camF); }
  }
  if (bandeja && conBandeja) {
    bandeja.dibujar(renderer,G,elBandeja,t,gw,gh,ar,Z,sinMovimiento);
  } else bandeja?.vaciar();
  frames++;
  if (t - tFps > 1000) { fps = frames * 1000 / (t - tFps); frames = 0; tFps = t; }
}
window.__g3d = { acento, enviar, get fps() { return fps; }, get activo() { return activo; }, renderer, items, cajas, frente: FR, album, get ahorro() { return ahorro; }, set ahorro(v) { ahorro = v; despertar(); } };
requestAnimationFrame(cuadro);
