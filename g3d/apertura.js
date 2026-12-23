// Aperturas breves en el espacio 3D de la ficha. Todo queda unido a su
// producto incluso en un pliego móvil. Las texturas pertenecen a los GLB.
import * as T from 'three';
import { corrugado } from './tempera.js';

const suave = (p,a,b) => T.MathUtils.smoothstep(p,a,b);
const plano = new T.PlaneGeometry(1,1);
const labio=corrugado(16), solapa=corrugado(8);
const cordon = new T.TubeGeometry(new T.CatmullRomCurve3([
  [0,0,0],[.12,.11,.03],[.29,.16,.01],[.40,.08,0],[.32,-.02,.02],
  [.18,-.035,.05],[0,0,.07],[.12,-.17,.04],[.29,-.23,.03]
].map(p=>new T.Vector3(...p))),24,.017,6,false);

// El piolín trenzado conserva el relieve al estirarse y al girar.
const hiloColor=[];
for(let i=0;i<cordon.attributes.position.count;i++){
  const luz=.84+.32*Math.sin(1.87*Math.floor(i/7)+Math.PI*(i%7)/3);
  hiloColor.push(luz,luz,luz);
}
cordon.setAttribute('color',new T.Float32BufferAttribute(hiloColor,3));

// El atlas de los perfiles conserva la cara frontal en las UV principales.
function recorte(u0,v0,u1,v1,curva=0) {
  const g=new T.PlaneGeometry(1,1,8,1), {uv,position}=g.attributes;
  for(let i=0;i<uv.count;i++) {
    const u=uv.getX(i), v=1-uv.getY(i);
    uv.setXY(i, u0+(u1-u0)*u, v0+(v1-v0)*v);
    position.setZ(i, curva*Math.sin(u*Math.PI));
  }
  return g;
}
const carton=recorte(.09,.48,.91,.93);
const papel=[recorte(0,0,.5,1,.12),recorte(.5,0,1,1,.12)];

export function abrirFicha(it, tiempo, mapa, tamAnterior) {
  const caja=it.t==='caja', raiz=new T.Group(), cuerpo=it.o.children[0];
  const mats=[], lados=[];
  const tam=it.o.userData.tam;
  it.o.add(raiz);
  function material(color,map=null) {
    const mat=new T.MeshBasicMaterial({color,map,side:T.DoubleSide,toneMapped:false,
      transparent:true,depthWrite:false,alphaTest:.035});
    mats.push(mat);
    return mat;
  }
  function agregar(padre,geo,mat,x,y,z,w,h,orden) {
    const objeto=new T.Mesh(geo,mat);
    objeto.position.set(x,y,z);
    objeto.scale.set(w,h,1);
    objeto.renderOrder=orden;
    padre.add(objeto);
    return objeto;
  }
  const base=material(0xfff4df,mapa);
  if(caja) {
    // El fondo oscuro y el canto separan la tapa de la boca de la caja.
    raiz.scale.set(tam.x,tam.y,tam.z);
    agregar(raiz,plano,material(0x633419),0,.892,.52,.95,.184,2);
    const borde=material(0xffffff), lomo=material(0x9f5d30);
    borde.vertexColors=true;
    agregar(raiz,labio,borde,0,.815,.54,.956,.033,3);
    for(const signo of [-1,1]) {
      const eje=new T.Group();
      raiz.add(eje); eje.position.set(signo*.47,.896,.55);
      agregar(eje,plano,lomo,-signo*.24,-.025,0,.488,.217,4);
      agregar(eje,carton,base,-signo*.24,0,.012,.49,.195,5);
      agregar(eje,solapa,borde,-signo*.24,.096,.024,.48,.034,6);
      lados.push({signo,eje});
    }
  } else {
    const hilo=material(0xec9d4f);
    hilo.vertexColors=true;
    // Reproducir el ancho que tenía el envoltorio antes de revelar el producto.
    const w=Math.min(tam.x, tamAnterior.x*1.1);
    raiz.scale.set(w,w*tamAnterior.y/tamAnterior.x,w);
    raiz.position.z=tam.z*.55;
    for (const signo of [-1,1]) {
      const eje=new T.Group();
      raiz.add(eje);
      agregar(eje,papel[signo>0?1:0],base,signo*.25,0,.02,.501,1,4);
      const lazo=agregar(eje,cordon,hilo,0,.345,.135,signo*.53,.62,6);
      lados.push({signo,eje,lazo});
    }
  }
  function fin() {
    raiz.removeFromParent();
    cuerpo.scale.setScalar(1); cuerpo.rotation.y=0;
    for(const m of mats) m.dispose();
    it.apertura=null;
  }
  function paso(ahora,quieto) {
    const p=Math.min(1,(ahora-tiempo)/(caja?330:260));
    if (quieto || p>=1) {fin();return caja?0:1;}
    const abrir=suave(p,.02,.61), caer=suave(p,.54,1);
    const op=1-caer;
    if(caja) {
      cuerpo.scale.y=1-.196*suave(p,0,.17);
      it.o.scale.x*=1-.315*abrir;
      it.o.scale.y*=1-.16*abrir-.53*caer;
      it.o.rotation.x=.12*abrir;
      for(const {signo,eje} of lados) eje.rotation.z=-signo*abrir*2.04;
    } else {
      const salir=suave(p,.07,.86);
      cuerpo.scale.setScalar(.46+.54*salir+.06*Math.sin(salir*Math.PI));
      cuerpo.rotation.y=(1-salir)*.62;
      for(const {signo,eje,lazo} of lados){
        eje.position.set(signo*.303*abrir,.5+.135*abrir-.22*caer,0);
        eje.rotation.y=signo*abrir*1.06;
        eje.rotation.z=-signo*(.19*abrir+.39*caer);
        eje.scale.x=1-.58*abrir;
        lazo.scale.x=signo*(.53+1.35*abrir);
        lazo.rotation.z=signo*(.62*abrir-.95*caer);
      }
    }
    for(const m of mats) m.opacity=op;
    return caja?op:1;
  }
  it.apertura={paso,fin};
}
