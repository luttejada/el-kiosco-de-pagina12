// La caja comparte renderer, reloj, texturas y geometrías de los modelos
// con la góndola. El DOM conserva el lugar, la partida y la alternativa 2D.
import * as T from 'three';
import { prepararCarton, CAPACIDAD, FONDO, ALTO } from './cartonBandeja.js';

const suave = T.MathUtils.smoothstep, mezclar = T.MathUtils.lerp;
const masa = t => ['sifon','pava','damajuana','maquina','radio','bandoneon'].includes(t) ? 1.45 :
  ['diario','caramelo','chupetin','empanada','alfajor'].includes(t) ? .73 : 1;
const centro = ALTO/2;
const giro = new T.Euler(), punto = new T.Vector3();

// La cámara encuadra sólo la bandeja dentro de la pantalla. El resto de la
// maqueta y los controles quedan inmóviles, también al girar el teléfono.
function encuadrar(cam,ancho,alto,cx,cy,px,d) {
  const k=cam.near/(px*d);
  cam.position.set(0,0,d).applyQuaternion(cam.quaternion);
  cam.updateMatrixWorld();
  cam.projectionMatrix.makePerspective(-cx*k,(ancho-cx)*k,cy*k,(cy-alto)*k,cam.near,cam.far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
function apoyo() {
  const m = new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{final:{value:0}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float final;
      void main(){
        vec2 p=vec2(max(0.,abs(v.x)-.55)*2.45,v.y);
        float contacto=1.-smoothstep(.02,.62,dot(p*vec2(1.45,2.9),p*vec2(1.45,2.9)));
        float suave=1.-smoothstep(.01,1.,dot(p,p));
        gl_FragColor=vec4(.009,.003,.0013,(.41*suave+.42*contacto)*(1.-.36*final));
        #include <colorspace_fragment>
      }`
  });
  const o=new T.Mesh(new T.PlaneGeometry(1,1),m);
  o.name='Sombra de la bandeja';
  return o;
}

// Primero se ocupa el centro y después los costados. Al crecer el pedido
// se deja la segunda hilera más baja, como en una vidriera.
function lugar(i,n,tam) {
  const atras=n<=3?n:Math.max(3,Math.ceil(n/2));
  // Las ventas siguientes se alternan entre las dos hileras. Las otras
  // piezas hacen espacio deslizando a los costados, sin cruzarse de fila.
  const frente=i<6 ? i>=3 : i%2===1;
  const m=frente?n-atras:atras;
  const j=i<6?i%3:Math.floor(i/2);
  const columna=j===0?0:j===1?m-1:j-1;
  const paso=Math.min(.285,.902/m);
  const x=(columna-(m-1)*.5)*paso;
  const z=n<=3?-.027:frente?.112:-.135;
  const ry=-x*.35 + (j%2 ? .035 : -.026);
  const a=Math.abs(Math.sin(ry)), c=Math.cos(ry);
  const escala=Math.min((paso-.016)/(tam.x*c+tam.z*a), (n<=3?.275:.221)/(tam.z*c+tam.x*a),
      (frente?.268:.402)/tam.y);
  return {x,z,ry,escala,frente};
}

// Mientras no hay ventas, componer una sola vez el volumen sobre un
// rectángulo transparente. La caché es local al contexto y se invalida
// al cambiar la carga, la resolución o el tamaño de la bandeja.
function reposo() {
  const plano=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,.1,4);
  cam.position.z=1;
  const fondo=new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace});
  const mat=new T.MeshBasicMaterial({map:fondo.texture,transparent:true,depthWrite:false,
    depthTest:false,toneMapped:false});
  const copia=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  plano.add(copia);
  let clave='', observando=false;
  function invalidar(){ clave=''; }
  function mostrar(renderer,escena,cabina,datos,ancho,cx,base,ox,oy,escala,d,w,h){
    if(!observando) {
      renderer.domElement.addEventListener('webglcontextrestored',invalidar);
      observando=true;
    }
    const pr=renderer.getPixelRatio(), cy=base-ancho*.3;
    const W=ancho*1.5, H=ancho*.86;
    const px=Math.min(980,Math.ceil(W*pr*1.35));
    const id=px+'|'+datos.join('/');
    if(clave!==id) {
      fondo.setSize(px,Math.ceil(px*H/W));
      const anterior=renderer.getRenderTarget();
      encuadrar(cabina,W,H,W/2+ox-cx,H/2+oy-cy,escala,d);
      renderer.setRenderTarget(fondo);
      try {
        renderer.clear(true,true,true);
        renderer.render(escena,cabina);
        clave=id;
      } finally { renderer.setRenderTarget(anterior); }
    }
    copia.scale.set(W/w,H/h,1);
    copia.position.set(2*cx/w-1,1-2*cy/h,0);
    renderer.render(plano,cam);
  }
  return {mostrar,invalidar};
}

export async function crearBandeja(nuevoModelo) {
  const {caja,sombras,pliegue,apoyoFrente}=await prepararCarton();
  const cache=reposo();
  const escena=new T.Scene(), cabina=new T.PerspectiveCamera(25,1,.05,16);
  const enVuelo=new T.Scene(), camV=new T.PerspectiveCamera(25,1,.05,16);
  const suelo=apoyo();
  caja.position.y=-centro;
  escena.add(caja,suelo);
  const piezas=new Map(), ventas=new Map();
  let partida=null, cantidad=0, cambio=0, piso=0, antes=0;
  const eje=new T.Quaternion(), neutro=new T.Quaternion(), hacia=new T.Vector3();

  function retirar(p) {
    p.grupo.removeFromParent();
    for(const m of p.modelo.userData.mats) m.dispose();
  }
  function vaciar(){
    if(!partida)return;
    cache.invalidar();
    for(const p of piezas.values()) retirar(p);
    piezas.clear();
    for(const v of ventas.values()) v.foto.removeAttribute('data-volumen');
    ventas.clear(); cantidad=0; piso=antes=0; partida=null;
  }
  function vender(g,i,foto,animacion,origen){
    if(!animacion || !origen || !Number.isFinite(origen.x)) return;
    if(g!==partida){ vaciar(); partida=g; }
    ventas.set(i,{foto,animacion,origen});
  }
  function crear(t) {
    const modelo=nuevoModelo(t), grupo=new T.Group();
    const tam=modelo.userData.tam;
    modelo.position.y=-tam.y/2;
    grupo.name='Venta · '+t;
    grupo.add(modelo);
    escena.add(grupo);
    return {grupo,modelo,tam,t,peso:masa(t),inicio:0,asiento:0};
  }

  function dibujar(renderer,g,el,t,w,h,app,Z,quieto) {
    if(partida!==g){ vaciar(); partida=g; }
    if(!el || el.hidden) return;
    const n=g.box.length;
    if(n!==cantidad){ cambio=t; antes=piso; }
    const abrir=quieto?1:suave(t-cambio,0,285);
    piso=mezclar(antes,n>3?.108:0,abrir);
    apoyoFrente.visible=pliegue.visible=piso>.0001;
    apoyoFrente.scale.y=Math.max(.0001,piso*.57);
    pliegue.scale.y=Math.max(.0001,piso);
    const final=el.classList.contains('final');
    const r=el.getBoundingClientRect();
    if(!r.width || !r.height) return;
    const mov=final ? el.getAnimations()[0] : null;
    const ms=mov ? Math.max(0,mov.currentTime-230) : 0;
    const salto=mov ? mov.effect.getComputedTiming().progress||0 : 0;
    if(final && !el.dataset.llegada && salto>=1) el.dataset.llegada=String(t);
    const fin=el.dataset.llegada ? (t-Number(el.dataset.llegada))/1000 : -1;
    // La bandeja 2D sigue marcando centro, tiempo y escala. Descontar el
    // rectángulo extra que produce su giro para que no se infle durante el vuelo.
    const ang=final ? .17453*Math.sin(Math.PI*salto) : 0;
    const ancho=r.width/Z/(Math.cos(ang)+.7143*Math.sin(ang));
    const alto=final ? ancho*5/7 : r.height/Z;
    const cx=(r.x+r.width*.5-app.left)/Z;
    const base=(r.y+r.height*.5-app.top)/Z+alto*.472;
    const exponer=quieto?0:suave(ms,130,750);
    const pausa=quieto||fin<0?0:suave(fin,0,.68);
    const orbita=quieto?0:Math.sin(salto*Math.PI)*.16 + .072*(exponer-pausa);
    const cabeceo=quieto||fin<0?0:.048*Math.sin(fin*25)*Math.exp(-fin*10);
    const elevacion=.42+.058*exponer+.044*pausa+cabeceo+.54*piso;
    eje.setFromEuler(giro.set(elevacion,orbita,quieto?0:ang,'ZXY'));
    cabina.quaternion.copy(eje).invert();
    const d=2.92-.28*exponer-.15*pausa;
    // Centrar por las esquinas proyectadas, no por el centro de masa de la carga.
    let izq=Infinity,der=-Infinity,abajo=Infinity;
    for(const x of [-.5,.5]) for(const y of [-centro,centro]) for(const z of [-FONDO/2,FONDO/2]){
      punto.set(x,y,z).applyQuaternion(eje);
      const k=d/(d-punto.z);
      izq=Math.min(izq,punto.x*k); der=Math.max(der,punto.x*k);
      abajo=Math.min(abajo,punto.y*k);
    }
    const escala=ancho*(1+.038*pausa)/(der-izq);
    const ox=cx-(izq+der)*.5*escala, oy=base+abajo*escala;
    encuadrar(cabina,w,h,ox,oy,escala,d);
    suelo.quaternion.copy(cabina.quaternion);
    const kS=(d+.69)/(d*escala);
    suelo.position.set((cx-ox+ancho*.012)*kS,(oy-base+ancho*.017)*kS,-.69).applyQuaternion(cabina.quaternion);
    suelo.scale.set(ancho*1.44*kS,ancho*(final?.31:.187)*kS,1);
    suelo.material.uniforms.final.value=final?1:0;

    // Los datos completos quedan en G.box. Acotar las mallas visibles en
    // pedidos largos para no renderizar productos ocultos por otros.
    const primero=Math.max(0,n-CAPACIDAD);
    for(const [i,p] of piezas) if(i<primero || i>=n || p.t!==g.box[i]){
      retirar(p); piezas.delete(i);
    }
    for(const [i,v] of ventas) if(i>=n || !v.foto.isConnected || final){
      const p=piezas.get(i);
      if(p && !quieto && !final && i<n) p.asiento=t;
      ventas.delete(i);
    }
    for(const b of sombras)b.z=0;
    for(let i=primero;i<n;i++){
      let p=piezas.get(i);
      if(!p){ p=crear(g.box[i]); piezas.set(i,p); }
      if(!p.destino || n!==cantidad){
        p.anterior=p.actual && {...p.actual};
        p.destino=lugar(i-primero,n-primero,p.tam);
        p.inicio=t;
      }
      const v=ventas.get(i);
      const destino=p.destino;
      const q=p.anterior && !quieto && !v ? suave(t-p.inicio,0,285) : 1;
      const a=p.anterior||destino;
      p.actual??={};
      const x=mezclar(a.x,destino.x,q),z=mezclar(a.z,destino.z,q);
      const ry=mezclar(a.ry,destino.ry,q),sc=mezclar(a.escala,destino.escala,q);
      Object.assign(p.actual,{x,z,ry,escala:sc});
      const altoP=p.tam.y*sc;
      // Dos pequeños rebotes balísticos. Los objetos de vidrio se asientan
      // más rápido que los de papel y la base nunca atraviesa el cartón.
      const dt=fin>=0?fin:p.asiento?(t-p.asiento)/1000:2;
      const u=dt*Math.sqrt(p.peso)/.164;
      const bote=quieto||u>=1.48 ? 0 : u<1 ? 4*u*(1-u) : .83*(u-1)*(1.48-u)*4;
      const dy=bote*(fin>=0?.022:.044)/p.peso;
      const vuelo=v ? Math.min(1,(v.animacion.currentTime||0)/v.animacion.effect.getTiming().duration) : 1;
      const tramo=.80;
      const caida=vuelo<tramo ? .29 : .29*(1-vuelo)/(1-tramo);
      const obj=p.grupo;
      obj.position.set(x,(destino.frente?apoyoFrente.scale.y:piso)-centro+altoP*.5+dy+caida,z);
      obj.scale.setScalar(sc);
      obj.rotation.set(.09*bote,ry,(i%2?1:-1)*.11*bote);
      if(v && !v.foto.dataset.volumen) v.foto.dataset.volumen='1';
      if(v && vuelo<tramo){
        // En el aire, proyección centrada en la pieza. Así el producto no se
        // estira al cruzar de una punta de la pantalla a la otra.
        const alpha=vuelo/tramo;
        hacia.copy(obj.position).applyQuaternion(eje);
        const k=escala*d/(d-hacia.z);
        const destX=ox+k*hacia.x, destY=oy-k*hacia.y;
        const orig=v.origen;
        const fuerza=4*alpha*(1-alpha);
        const radio=Math.min(orig.y*.54,Math.max(31,Math.abs(orig.x-destX)*.17+30));
        const xx=mezclar(orig.x,destX,suave(alpha,0,1));
        const yy=mezclar(orig.y,destY,alpha)-fuerza*radio/Math.sqrt(p.peso);
        const magnitud=mezclar(orig.escala,sc*k,suave(alpha,0,1))*(1+.052*fuerza);
        if(obj.parent!==enVuelo) enVuelo.add(obj);
        obj.position.set(0,0,0);
        obj.scale.setScalar(1);
        obj.quaternion.premultiply(eje);
        obj.quaternion.slerp(neutro,1-alpha);
        const signo=Math.sign(destX-orig.x)||1;
        obj.rotateY(signo*fuerza*.61/p.peso);
        obj.rotateZ(-signo*fuerza*.32/p.peso);
        obj.rotateX(-.17*fuerza);
        p.proyeccion={xx,yy,magnitud};
        continue;
      }
      if(obj.parent!==escena) escena.add(obj);
      sombras[i-primero].set(x,z,p.tam.x*sc*(1-suave(dy+caida,.02,.24)),altoP);
    }
    cantidad=n;
    if(!final && !ventas.size && (quieto || t-cambio>925)) {
      cache.mostrar(renderer,escena,cabina,g.box,ancho,cx,base,ox,oy,escala,d,w,h);
    } else {
      renderer.clearDepth();
      renderer.render(escena,cabina);
    }
    if(enVuelo.children.length){
      for(const obj of enVuelo.children) obj.visible=false;
      for(const [i] of ventas){
        const p=piezas.get(i);
        if(p?.grupo.parent!==enVuelo)continue;
        const {xx,yy,magnitud}=p.proyeccion;
        encuadrar(camV,w,h,xx,yy,magnitud,Math.max(.85,p.tam.y*4));
        p.grupo.visible=true;
        renderer.clearDepth();
        renderer.render(enVuelo,camV);
        p.grupo.visible=false;
      }
      for(const obj of enVuelo.children) obj.visible=true;
    }
    if(!el.dataset.volumen) el.dataset.volumen='1';
  }
  // ¿Se está moviendo algo? Si no, la bandeja no pide cuadros.
  function activa(g,el,t){
    if(!el || el.hidden) return false;
    if(partida!==g || g.box.length!==cantidad || ventas.size || t-cambio<1000) return true;
    if([...piezas.values()].some(p=>t-p.asiento<1000)) return true;
    return el.classList.contains('final') && !(el.dataset.llegada && t-Number(el.dataset.llegada)>1500);
  }
  return {vender,dibujar,vaciar,activa};
}
