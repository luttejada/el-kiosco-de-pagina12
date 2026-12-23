// Fondo del menú principal en 3D: la ilustración de inicio armada como maqueta.
// Cada pieza (kiosco con el balcón, hojas, maceta, farol, bolardos, la plaza con la reja y los árboles,
// el Congreso, el piso, las nubes, los pájaros y el cielo) es la misma de la ilustración, con su volumen,
// parada a su distancia. Desde la cámara se ve igual que el original; con el movimiento se nota la maqueta.
// Hay un armado para PC (ilustración horizontal) y otro para celular (vertical).
// Sólo dibuja mientras se ve el inicio; si WebGL no está o algo falla, queda la ilustración de siempre.
import * as THREE from 'three';
import { copa } from './luz.js';
import { abrir } from './abrir.js';
import { sinPlaca } from './placa.js';

const RAIZ = new URL('./', import.meta.url).href;
const DIR = RAIZ + 'modelo/inicio3d/';
const q = new URLSearchParams(location.search);
if (q.has('2d')) await new Promise(() => {});

const app = document.getElementById('app'), home = document.getElementById('home');
const lienzo = document.createElement('canvas');
lienzo.id = 'ciudad3d'; lienzo.setAttribute('aria-hidden', 'true');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (e) { await new Promise(() => {}); }
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x0e1633);
const anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const texLoader = new THREE.TextureLoader();
const escena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera();
cam.matrixAutoUpdate = true;

// La copa se proyecta en coordenadas de la maqueta, sin deslizarse al
// acercar la cámara. El sol y la vegetación usan el mismo reloj.
const follaje=copa(), reloj={value:0};
function solDePlaza(mat,nombre){
  const suelo=nombre==='piso';
  if(!suelo && !['kiosco','maceta','farol'].includes(nombre))return;
  mat.customProgramCacheKey=()=>suelo?'plazaPiso':'plazaRelieve';
  mat.onBeforeCompile=s=>{
    s.uniforms.uHojas=follaje;
    s.uniforms.uReloj=reloj;
    s.vertexShader='varying vec3 vPlaza;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vPlaza=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader='uniform float uReloj; uniform sampler2D uHojas; varying vec3 vPlaza;\n'+
      s.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 sitio=${suelo?'vPlaza.xz*vec2(.135,.107)':'vPlaza.xy*vec2(.146,.17)+vPlaza.z*vec2(.061,-.054)'};
        float brisa=.6*sin(uReloj*1.1+sitio.x*5.)+.4*sin(uReloj*2.3+sitio.x*10.);
        sitio+=vec2(.016,.008)*brisa;
        float sombra=texture2D(uHojas,sitio).r;
        vec3 tarde=mix(vec3(1.145,1.058,.95),vec3(.55,.595,.695),sombra);
        outgoingLight*=mix(vec3(1.),tarde,${suelo?'.88':'.58'});
        #include <opaque_fragment>
      `);
  };
}

// Golondrinas de cartulina. El lomo sigue la trayectoria y las dos alas
// se abren alrededor de sus propias bisagras. Medidas en el dibujo original.
function bandada(M, grupo) {
  const vertical=M.alto>M.ancho, z=60, px=z/M.focal_px;
  const pos=[],col=[],alas=[];
  function cara(a,b,c,tono,ala=0) {
    const tinta=new THREE.Color(tono);
    for(const p of [a,b,c]) {
      pos.push(...p); col.push(tinta.r,tinta.g,tinta.b); alas.push(ala);
    }
  }
  const cola=[-8,0,0], pecho=[4,-4,0], pico=[13,1,0], nuca=[7,3,0];
  cara(cola,pecho,nuca,0x29373b);
  cara(pecho,pico,nuca,0x344348);
  cara([0,-2,.2],pecho,[10,0,.2],0xf1bd75);
  cara([-3,1,0],[-16,-4,1],[-8,-2,0],0x253137);
  cara([-3,1,0],[-15,3,-1],[-8,-2,0],0x384446);
  for(const lado of [-1,1]){
    const punta=[-10,6,lado*18], codo=[3,4,lado*11], pluma=[-6,2,lado*8];
    cara([-6,0,0],[5,0,0],codo,lado>0?0x35454a:0x657478,lado);
    cara([-6,0,0],pluma,codo,0x232d34,lado);
    cara(pluma,codo,punta,lado>0?0x27383e:0x485b5e,lado);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('ala',new THREE.Float32BufferAttribute(alas,1));
  const aves=[[0,0,1],[-55,28,.75],[-95,-14,.6]].map(([dx,dy,tam],i)=>{
    const giro={value:0};
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,toneMapped:false});
    mat.onBeforeCompile=s=>{
      s.uniforms.uGiro=giro;
      s.vertexShader='attribute float ala; uniform float uGiro;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float a = .39-ala*uGiro;
        transformed.yz = mat2(cos(a),sin(a),-sin(a),cos(a))*position.yz;
      `);
    };
    const m=new THREE.Mesh(g,mat);
    m.name='Golondrina '+(i+1); m.renderOrder=3;
    m.scale.setScalar(px*tam*(vertical?1.65:1.15));
    grupo.add(m);
    return {dx,dy,giro,m};
  });
  return (s,k)=>{
    const escala=vertical?1.6:1, base=vertical?692:1260;
    const x=((base+180+(s-1.5*k)*94)%(M.ancho+630))-180;
    for(const [i,{dx,dy,giro,m}] of aves.entries()){
      const a=s*1.16+i*.88;
      const y=(vertical?423:196)+escala*(dy+k*(13*Math.sin(a)+28*Math.sin(s*.49)));
      m.position.set((x+dx*escala-M.ancho/2)*px,M.altura_camara-(y-M.horizonte_px)*px,-z);
      m.rotation.z=.08-k*.13*Math.cos(a);
      const pulso=.5+.5*Math.sin(a*1.6);
      giro.value=.36+k*(.15+.76*pulso)*Math.sin(12*s+2.3*i)+.21*Math.cos(a);
    }
  };
}

// ---------- carga de un armado ----------
async function cargarArmado(o) {
  const dir = DIR + o + '/';
  const M = await fetch(dir + 'escena.json').then(r => { if (!r.ok) throw new Error('sin escena'); return r.json(); });
  const grupo = new THREE.Group(); grupo.visible = false;
  const vivos = { hojas: [], pajaros: [], nubes: null };
  await Promise.all(M.piezas.map(async (p) => {
    const [buf, tex] = await Promise.all([
      fetch(dir + p.n + '.bin').then(abrir),
      new Promise((res, rej) => texLoader.load(dir + p.n + '.webp', res, undefined, rej)),
    ]);
    const pos = new Float32Array(buf, 0, p.v * 3), uv = new Float32Array(buf, p.v * 12, p.v * 2), idx = new Uint32Array(buf, p.v * 20, p.i);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = anis;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: !p.opaco, alphaTest: p.opaco ? 0 : 0.02, depthWrite: true });
    solDePlaza(mat,p.n);
    let m = new THREE.Mesh(g, mat);
    m.renderOrder = p.orden; m.frustumCulled = false;
    let nodo = m;
    if (p.pivote) {
      // las hojas se mecen desde donde entra la rama
      const piv = new THREE.Vector3((p.pivote[0] - M.ancho / 2) / M.focal_px * p.z, M.altura_camara - (p.pivote[1] - M.horizonte_px) / M.focal_px * p.z, -p.z);
      nodo = new THREE.Group(); nodo.position.copy(piv); m.position.copy(piv).multiplyScalar(-1); nodo.add(m);
      vivos.hojas.push(nodo);
    }
    if (p.pajaro) {
      const z = 80, cpos = new THREE.Vector3((p.centro[0] - M.ancho / 2) / M.focal_px * z, M.altura_camara - (p.centro[1] - M.horizonte_px) / M.focal_px * z, -z);
      const c = new THREE.Group(); c.position.copy(cpos); c.userData.p0 = cpos.clone(); m.position.copy(cpos).multiplyScalar(-1); c.add(m); nodo = c; vivos.pajaros.push(c);
    }
    if (p.nubes) vivos.nubes = m;
    grupo.add(nodo);
  }));
  vivos.hojas.sort((a,b)=>a.position.z-b.position.z);
  if(!vivos.pajaros.length) vivos.volar=bandada(M,grupo);
  escena.add(grupo);
  return { M, grupo, vivos };
}

// ---------- cámara: la del dibujo, con el cuadro recortado como el fondo CSS (cover) ----------
let armados = {}, actual = null, ancho = 1, alto = 1;
const par = { x: 0, y: 0, tx: 0, ty: 0 };
const preferencia = matchMedia('(prefers-reduced-motion: reduce)');
const reducido = () => document.documentElement.dataset.motion ? document.documentElement.dataset.motion === 'reduced' : preferencia.matches;
addEventListener('pointermove', (e) => { par.tx = (e.clientX / innerWidth - .5) * 2; par.ty = (e.clientY / innerHeight - .5) * 2; }, { passive: true });
addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; par.tx = Math.max(-1, Math.min(1, e.gamma / 25)); par.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 25)); }, { passive: true });

// Mientras se juega, la plaza no ocupa memoria de video. Los datos quedan y Three los vuelve a subir al regresar.
let ocultaDesde = 0, suelta = false;
function soltar() {
  suelta = true;
  for (const A of Object.values(armados)) A.grupo.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); });
  renderer.setDrawingBufferSize(1, 1, 1); ancho = alto = 0;
}
function encuadrar(avance = 0) {
  const A = actual; if (!A) return;
  const M = A.M, n = 0.05, f = 6000;
  const s = Math.max(ancho / M.ancho, alto / M.alto);
  const escala = .965 / (1 + .21 * avance);
  const wv = ancho / s * escala, hv = alto / s * escala;   // un poco más cerca: al moverse nunca se ve el borde de las piezas
  // El frente está a la izquierda de la plaza en ambos encuadres.
  const ax = (M.ancho - wv) * (.5 - avance * .38);
  const ay = (M.alto - hv) * (A.anclaY + avance * (.38 - A.anclaY));
  const cx = M.ancho / 2, cy = M.horizonte_px, F = M.focal_px;
  A.amp = (wv / F) / (1672 / 1200);   // mismo corrimiento en pantalla en PC y celular
  cam.projectionMatrix.makePerspective((ax - cx) / F * n, (ax + wv - cx) / F * n, (cy - ay) / F * n, (cy - ay - hv) / F * n, n, f);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
// Sólo se pide la otra plaza al girar. Las descargas en curso se comparten
// y nunca eligen por su cuenta la orientación que se muestra.
const pendientes = new Map();
let repintar = true;
function orientacion() {
  const r = app.getBoundingClientRect();
  return r.width >= r.height ? 'h' : 'v';
}
function asegurar(o) {
  if (armados[o]) return Promise.resolve();
  if (!pendientes.has(o)) {
    const solicitud = cargarArmado(o).then(a=>{
      a.anclaY = o==='h' ? .5 : 1;
      armados[o] = a;
      if (orientacion()===o) medir();
    }).catch(e=>console.warn('Kiosco: plaza ilustrada',e)).finally(()=>pendientes.delete(o));
    pendientes.set(o,solicitud);
  }
  return pendientes.get(o);
}
function medir() {
  const r = app.getBoundingClientRect();
  const w = Math.max(1,Math.round(r.width)), h = Math.max(1,Math.round(r.height));
  const dpr = Math.min(devicePixelRatio || 1, w > 900 ? 1.5 : 2);
  if (ancho!==w || alto!==h || renderer.getPixelRatio()!==dpr) {
    ancho=w; alto=h;
    renderer.setDrawingBufferSize(w,h,dpr);
  }
  const o = r.width>=r.height ? 'h' : 'v';
  const A = armados[o] || null;
  if (A!==actual) {
    if (actual) actual.grupo.visible = false;
    actual=A;
    if (A) A.grupo.visible=true;
  }
  if (!A) {
    document.documentElement.classList.remove('ciudad3d');
    asegurar(o);
    return;
  }
  encuadrar();
  repintar = true;
}

// ---------- puesta en marcha ----------
const css = document.createElement('style');
css.textContent = `#ciudad3d{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:none}
html.ciudad3d #ciudad3d{display:block}
html.ciudad3d #app:not(:has(#home:not(.off))) #ciudad3d{display:none}
#home{z-index:1}`;
document.head.appendChild(css);
app.prepend(lienzo);
new ResizeObserver(medir).observe(app);
await asegurar(orientacion());
if (q.has('ciudadcomp')) {   // superposición con la ilustración, para revisar
  const o = document.createElement('div');
  o.style.cssText = 'position:absolute;inset:0;z-index:50;pointer-events:none;opacity:' + (q.get('ciudadcomp') || '.5') + ';background:50% 50%/cover no-repeat';
  app.appendChild(o);
  const ap = () => { const v = actual === armados.v; o.style.backgroundImage = `url(skin/img/inicio/${v ? 'fondo-vertical' : 'fondo-horizontal'}.webp)`; o.style.backgroundPosition = v ? '50% 100%' : '50% 50%'; };
  addEventListener('resize', () => setTimeout(ap)); setTimeout(ap, 50);
}


let fps = 0, nfr = 0, t0 = performance.now(), tAnt = performance.now();
const quieto = q.has('quieto') || sinPlaca;   // sin placa de video, la plaza se dibuja una vez y queda quieta
let salida = null;
function terminar() {
  salida = null;
  cam.position.z = 0;
  lienzo.style.removeProperty('display');
  lienzo.style.removeProperty('opacity');
  encuadrar();
}
function acercar() {
  if (!actual || quieto || reducido() || document.hidden) return;
  salida = performance.now();
  lienzo.style.display = 'block';
}
window.__ciudad = { acercar, terminar, get fps() { return fps; }, escena, cam, armados, medir, get actual() { return actual; } };
function cuadro(t) {
  requestAnimationFrame(cuadro);
  const oculta = home.classList.contains('off');
  let avance = 0;
  if (salida !== null) {
    const u = Math.max(0,(t-salida)/430);
    if (!oculta || reducido() || document.hidden || u>=1) terminar();
    else {
      avance = u*u*(3-2*u);
      encuadrar(avance);
      lienzo.style.opacity = String(1-Math.pow(avance,1.7));
    }
  }
  if ((oculta && salida === null) || document.hidden || !actual) {
    repintar = true;
    if (!oculta || !actual) ocultaDesde = 0;
    else if (!ocultaDesde) ocultaDesde = t;
    else if (!suelta && t - ocultaDesde > 4000) soltar();
    return;
  }
  ocultaDesde = 0;
  if (suelta) { suelta = false; medir(); }
  const sinMovimiento = quieto || reducido() || document.documentElement.dataset.effects === 'light';
  if (!repintar && sinMovimiento && salida===null) return;
  repintar = !sinMovimiento;
  const dt = Math.min(.05, (t - tAnt) / 1000); tAnt = t;
  const k = sinMovimiento ? 0 : 1, s = k * t / 1000;
  par.x += (par.tx - par.x) * Math.min(1, dt * 2.5); par.y += (par.ty - par.y) * Math.min(1, dt * 2.5);
  const M = actual.M;
  // la cámara se corre apenas (como mirar la maqueta moviendo la cabeza); el cuadro queda fijo
  const ka = k * (actual.amp || 1);
  cam.position.set(ka * (-avance * .095 + par.x * 0.04 + Math.sin(s * .13) * 0.015), M.altura_camara + ka * (-par.y * 0.02 + Math.sin(s * .19) * 0.006), -.09*avance);
  cam.updateMatrixWorld();
  {
    const V = actual.vivos;
    // Los recortes y sus sombras comparten poses. La cámara sigue el puntero sin escalones.
    const foto = Math.floor(s * 15) / 15;
    reloj.value=foto;
    V.volar?.(foto,k);
    for (const [i,h] of V.hojas.entries()) {
      const brisa=.6*Math.sin(foto*1.1+i*.9)+.4*Math.sin(foto*2.3+i*2.1);
      h.rotation.z=k*(brisa*.031+.006*Math.sin(foto*.53+i));
      h.rotation.x=k*Math.sin(foto*.7+i)*.022;
    }
    for (const [i, b] of V.pajaros.entries()) {
      const a = foto * .35 + i * 2.1;
      b.position.copy(b.userData.p0); b.position.x += k*(Math.sin(a)*1.6+Math.sin(a*.37)*1.2); b.position.y += k*Math.sin(a*1.9)*.5;
      b.scale.y = 1 + k*Math.sin(foto * 7 + i * 2) * .14;
    }
    if (V.nubes) V.nubes.position.x = Math.sin(foto * .02) * 60;
  }
  renderer.render(escena, cam);
  if (!document.documentElement.classList.contains('ciudad3d')) document.documentElement.classList.add('ciudad3d');
  nfr++; if (t - t0 > 1000) { fps = nfr * 1000 / (t - t0); nfr = 0; t0 = t; }
}
requestAnimationFrame(cuadro);
