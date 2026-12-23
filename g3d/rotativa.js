// La rotativa comparte la posición del pliego del juego. La geometría está
// en unidades de alto de la máquina, independiente del tamaño del tablero.
import * as T from 'three';
import { pintar, pincel } from './tempera.js';

function rodillo() {
  const pos=[], nor=[], tint=[];
  function unir(g, color, x, y, z, ang=0) {
    g.rotateZ(ang); g.translate(x,y,z);
    const c=new T.Color(color), a=g.attributes;
    for(let j=0;j<(g.index?.count??a.position.count);j++) {
      const i=g.index?g.index.getX(j):j;
      pos.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));
      nor.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));
      tint.push(c.r,c.g,c.b);
    }
    g.dispose();
  }
  function disco(r,h,z,c) {unir(new T.CylinderGeometry(r,r,h,32).rotateX(Math.PI/2),c,0,0,z)}
  disco(.475,.13,.065,0x402319);
  disco(.43,.14,.13,0xa5662e);
  disco(.355,.1,.17,0x244d47);
  unir(new T.TorusGeometry(.38,.035,6,32),0xf2bc62,0,0,.23);
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    unir(new T.BoxGeometry(.29,.055,.05),0xb88148,.204*Math.cos(a),.204*Math.sin(a),.23,a);
    unir(new T.SphereGeometry(.027,6,4),0xffdd98,.414*Math.cos(a),.414*Math.sin(a),.207);
  }
  disco(.154,.1,.24,0x633817);
  disco(.128,.1,.28,0xf5c168);
  unir(new T.BoxGeometry(.16,.035,.024),0x4b2414,0,0,.33,-.45);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  return geo;
}

// Papel continuo con marcas de registro, dobleces, columnas de tinta y
// una flecha por pliego. La cenefa fija oculta la entrada bajo los rodillos.
const papel = `
  float x = vCoord.x * ancho;
  float y = vCoord.y;
  float borde = min(y,1.-y);
  float costado = min(x,ancho-x);
  // La fibra acompaña cada pliego al desplazarse. Las dos guías fijas
  // mantienen su propio relieve independiente de la animación del papel.
  float tramoPapel=fract((x-paso)/tramo);
  float tinta=fibraDePapel(vec3(tramoPapel*.57,y*.19,0.));
  float guia=fibraDePapel(vec3(x*.17,y*.21,0.));
  vec3 color = vec3(.039,.082,.069);
  float luz = clamp(.86+.25*y,.7,1.);
  if(borde<.035) color=vec3(.092,.034,.009);
  else if(borde<.105) color=mix(vec3(.22,.095,.019),vec3(.89,.48,.126),smoothstep(.04,.105,borde));
  else if(borde<.19) color*=.72;
  else if(costado>.41) {
    float u=tramoPapel;
    float v=(y-.19)/.62;
    float pliegue=min(u,1.-u);
    float grano=clamp(.52+tinta,0.,1.);
    color=vec3(.84,.632,.36)*(.99+.54*tinta);
    float dv=abs(v-.5);
    if (u>.075 && u<.585 && dv<.32){
      float linea=fract((v+.04)*6.);
      float columna=fract((u-.075)*3.92);
      if(linea<.46 && columna<.87) color*=.34+.19*grano;
    }
    float punta=abs(u-.816+dv*.28);
    if(dv<.345 && (punta<.04 || abs(punta-.112)<.03 && u<.816-dv*.28))
      color=vec3(.47,.052,.015);
    if (dv>.39 && fract(u*12.)<.36) color*=.39;
    color*=.66+.34*smoothstep(0.,.075,pliegue);
    if(u<.014) color*=.35;
    color*=.61+.39*smoothstep(.40,.96,costado);
    luz*=.7+.3*smoothstep(.19,.32,borde);
  }
  if(borde<.19) color*=1.+.84*guia;
  if(costado<.6) color*=.67;
  gl_FragColor=vec4(color*luz,1.);
`;

export function crearRotativa() {
  const escena=new T.Scene(), cam=new T.OrthographicCamera(0,1,0,-1,.1,30);
  cam.position.z=10;
  const unif={ancho:{value:1},paso:{value:0},tramo:{value:2.5}};
  const banda=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:unif,
    vertexShader:'varying vec2 vCoord; void main(){vCoord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:pincel({uniforms:unif})+'varying vec2 vCoord; uniform float ancho,paso,tramo; void main(){\n'+papel+'\n#include <colorspace_fragment>\n}'
  }));
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.62});
  pintar(metal,.65);
  const izq=new T.Mesh(rodillo(),metal), der=izq.clone();
  const sol=new T.DirectionalLight(0xffebcc,2.1);
  sol.position.set(-3,4,5);
  escena.add(banda,izq,der,sol,new T.AmbientLight(0xfff3df,1.58));
  return function dibujar(renderer, G, w, h, quieto) {
    const geo=G.geo, alto=geo.altoPrensa;
    if (!G.nb || !alto) return;
    const ancho=w/alto, eje=-(geo.beltY+geo.shelfH)/alto-.5;
    cam.right=ancho; cam.bottom=-h/alto; cam.updateProjectionMatrix();
    banda.scale.x=ancho;
    banda.position.set(ancho/2,eje,0);
    izq.position.set(.52,eje,.01); der.position.set(ancho-.52,eje,.01);
    // Ajustar un número entero de tramos y de vueltas para que el bucle cierre.
    const paso=quieto?0:G.off/alto;
    const vuelta=geo.loop/alto;
    unif.ancho.value=ancho;
    unif.tramo.value=vuelta/Math.max(1,Math.round(vuelta/2.55));
    unif.paso.value=paso;
    izq.rotation.z=der.rotation.z=-paso*Math.PI*2*Math.round(vuelta/2.7)/vuelta;
    renderer.clearDepth();
    renderer.render(escena,cam);
  };
}
