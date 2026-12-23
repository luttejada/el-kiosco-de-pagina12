// Utilería de la calle. Pintamos el volumen de una vez en espacio lineal.
// Una sola malla por conjunto, con los pliegues y los cantos ya iluminados.
import * as T from 'three';
import { tomarPapel, pintar, corrugado } from './tempera.js';

const V=T.Vector3, tau=2*Math.PI;
const sol=new V(-.61,.73,.46).normalize();
function taller(){
  const pos=[], rgb=[], idx=[], flex=[];
  function punto(x,y,z,c,f=0){
    pos.push(x,y,z); rgb.push(c.r,c.g,c.b); flex.push(f);
  }
  function pieza(g,color,f=0){
    const {position:p,normal:n}=g.attributes, inicio=pos.length/3;
    const base=new T.Color(color), normal=new V();
    for(let i=0;i<p.count;i++){
      if(g.attributes.color)base.fromBufferAttribute(g.attributes.color,i);
      const luz=normal.fromBufferAttribute(n,i).dot(sol);
      const c=base.clone().multiplyScalar(.61+.55*luz+.12*Math.abs(luz));
      if(luz>.64) c.addScalar(.085*(luz-.64));
      punto(p.getX(i),p.getY(i),p.getZ(i),c,f);
    }
    for(const i of g.index.array) idx.push(inicio+i);
  }
  function varilla(a,b,r,color,f=0,r2=r){
    const d=new V(...b).sub(new V(...a)), centro=new V(...a).addScaledVector(d,.5);
    const g=new T.CylinderGeometry(r2,r,d.length(),r<.012?5:9,1,true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));
    pieza(g.translate(...centro.toArray()),color,f);
  }
  function curva(puntos,r,color,n=14){
    const c=new T.CatmullRomCurve3(puntos.map(a=>new V(...a)));
    // Un cordón enrollado a mano varía un poco de espesor a lo largo
    // del eje. La costura duplica los vértices de cada anillo.
    const g=new T.TubeGeometry(c,n,r,6,false);
    const {position:p,normal:norm}=g.attributes;
    for(let i=0;i<p.count;i++){
      const a=Math.floor(i/7), b=i%7;
      const d=r*(.068*Math.sin(a*1.59)+.053*Math.cos(a*2.41+b*tau/6));
      p.setXYZ(i,p.getX(i)+d*norm.getX(i),p.getY(i)+d*norm.getY(i),p.getZ(i)+d*norm.getZ(i));
    }
    pieza(g,color);
  }
  function bola(x,y,z,r,color,h=1,f=0){
    pieza(new T.SphereGeometry(r,10,6).scale(1,h,1).translate(x,y,z),color,f);
  }
  // Hoja de papel plegada. El nervio queda hacia el observador.
  function hoja(x,y,z,a,l,w,color,f){
    const ini=pos.length/3, c=new T.Color(color);
    for(const [s,t,h,b] of [[0,0,0,.35],[.31,-.94,.08,.62],[.47,0,.45,1.18],[.26,1,.07,.88],
      [.54,.76,.07,.93],[.6,.94,.14,1.08],[1,0,-.2,1.15],[.68,-.74,0,.53],[.48,-.78,.09,.59]]){
      punto(x+l*s*Math.cos(a)-w*t*Math.sin(a),y+l*s*Math.sin(a)+w*t*Math.cos(a),z+w*h,
        c.clone().multiplyScalar(b),f*(.70+.30*s));
    }
    const borde=[0,1,8,7,6,5,4,3,0];
    for(let j=1;j<borde.length;j++) idx.push(ini+2,ini+borde[j-1],ini+borde[j]);
  }
  // Pétalos de papel con una nervadura levantada, algo torcidos por la
  // cola. El recorte se pliega sobre la cara visible del ramo.
  function petalo(x,y,a,r,color){
    const k=pos.length/3, base=new T.Color(color);
    const ca=Math.cos(a), sa=Math.sin(a);
    for(const [u,v,z,l] of [[0,0,.176,.36],[.54,-.4,.206,.61],[.92,-.24,.196,.81],
      [1,.08,.192,1.22],[.785,.38,.2,1],[.37,.33,.207,.64],[.53,0,.226,1.18]]){
      punto(x+r*(u*ca-v*sa),y+r*(u*sa+v*ca),z,
        base.clone().multiplyScalar(l*(.87+.21*(sa-ca))));
    }
    for(let j=0;j<6;j++)idx.push(k+6,k+j,k+(j+1)%6);
  }
  function terminar(nombre,U){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
    if(U){
      g.setAttribute('flex',new T.Float32BufferAttribute(flex,1));
      mat.onBeforeCompile=s=>{
        Object.assign(s.uniforms,U);
        s.vertexShader='uniform float uT,uQuieto,uDetalle; attribute float flex;\n'+
          s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            float tiempoPapel=floor(uT*12.)/12.;
            float onda = sin(tiempoPapel*1.1+position.x*.9)*.6+sin(tiempoPapel*2.3+position.x*2.1)*.4;
            float giro = sin(tiempoPapel*2.6+position.x*3.8+position.y*4.);
            transformed.xy += (1.-uQuieto)*uDetalle*flex*vec2(.072*onda+.016*giro,.019*giro);
          `);
      };
      mat.customProgramCacheKey=()=>'hojasDePapel';
    }
    const m=new T.Mesh(g,mat); m.name=nombre; return m;
  }
  return {pieza,varilla,curva,bola,hoja,petalo,terminar};
}

function rodado(){
  const {pieza,varilla:v,curva,bola,hoja,petalo,terminar}=taller();
  const turquesa=0x409889, filete=0xf3c479, cuero=0x974326, bronce=0xd09857, oscuro=0x402821;
  // Cubiertas de banda blanca, aros, mazas y guardabarros.
  for(const x of [-.68,.68]){
    const aro=(r,t,color,z)=>pieza(new T.TorusGeometry(r,t,7,44).translate(x,.38,z),color);
    aro(.345,.038,0x332925,0);
    aro(.338,.014,0xefca92,.029);
    aro(.304,.012,0xb2aba1,.003);
    for(let i=0;i<18;i++){
      const a=tau*i/18;
      v([x,.38,.012],[x+.305*Math.cos(a),.38+.305*Math.sin(a),0],.005,0xc2b7a0);
    }
    bola(x,.38,.061,.046,bronce);
    bola(x,.38,.102,.022,oscuro);
    const arco=Array.from({length:14},(_,i)=>{
      const a=(x<0 ? .48 : .14)+2.71*i/13;
      return [x+.405*Math.cos(a),.38+.405*Math.sin(a),.012];
    });
    curva(arco,.026,turquesa,24);
    curva(arco.map(([x,y])=>[x,y,.037]),.006,filete,24);
    v([x,.38,.045],arco[x<0?13:0],.009,bronce);
  }
  // Cuadro bajo de paseo, dos filetes, cadena y pedales.
  v([-.68,.38,.04],[-.13,.36,.04],.023,turquesa);
  v([-.68,.38,.04],[-.32,.85,.04],.017,turquesa);
  v([-.13,.36,.04],[-.37,1,.04],.032,turquesa);
  for(const d of [0,.112]){
    const p=[[-.15-d*.5,.375+d,.04],[.09,.45+d,.04],[.39,.819+d,.04]];
    curva(p,d ? .019 : .032,turquesa);
    curva(p.map(([x,y])=>[x,y,.067-d*.1]),.005,filete);
  }
  curva([[.68,.38,.058],[.56,.506,.058],[.356,1.063,.058]],.03,turquesa);
  for(const y of [.81,.96])bola(.36+(1.06-y)*.38,y,.054,.042,bronce,.65);
  for(const y of [.32,.44])v([-.68,.38+(y-.38)*.48,.09],[-.13,y,.09],.011,oscuro);
  pieza(new T.TorusGeometry(.107,.021,6,21).translate(-.13,.36,.103),bronce);
  bola(-.13,.36,.1,.084,oscuro);
  v([-.13,.36,.155],[-.051,.22,.155],.016,filete);
  v([-.109,.219,.155],[.015,.219,.155],.024,oscuro);
  v([-.37,.95,.045],[-.4,1.07,.045],.021,bronce);
  curva([[-.55,1.079,.05],[-.46,1.057,.05],[-.23,1.069,.05]],.049,cuero);
  curva([[.365,1.025,.049],[.327,1.198,.04],[.194,1.226,.16],[.07,1.217,.16]],.022,bronce);
  v([.195,1.226,.16],[.05,1.217,.16],.035,cuero);
  bola(.34,1.228,.025,.048,filete);
  v([-.91,.82,0],[-.34,.82,0],.019,cuero);
  pieza(corrugado(10).scale(.56,.034,1).translate(-.625,.82,.021),0xffffff);
  // Los dos remaches del asiento y el vivo gastado en la parte superior.
  curva([[-.54,1.111,.083],[-.45,1.093,.086],[-.25,1.101,.081]],.007,0xe5ac6d,10);
  for(const x of [-.53,-.26])bola(x,1.065,.098,.011,bronce);
  v([-.86,.82,0],[-.68,.38,.04],.011,bronce);
  bola(-.908,.816,.003,.036,0xe64d32);
  // Canasto de mimbre y ramito de flores de papel.
  v([.74,.836,.02],[.74,1.116,.02],.167,0x9c5627,0,.234);
  for(let i=0;i<6;i++){
    const y=.85+.051*i;
    pieza(new T.TorusGeometry(.17+.013*i,.018,5,16).rotateX(Math.PI/2).translate(.74,y,.02),i%2?0xe6a555:0xc48642);
  }
  for(let i=0;i<7;i++){
    const a=.28+.422*i;
    v([.74+.17*Math.cos(a),.84,.02+.17*Math.sin(a)],[.74+.24*Math.cos(a),1.116,.02+.24*Math.sin(a)],.012,0xffca75);
  }
  for(let i=0;i<11;i++) hoja(.74,1.1,.07,.12+i*.29,.29+.03*Math.cos(i*2),.062,i%2?0x82933d:0x546735,0);
  for(const [x,y,c] of [[.53,1.17,0xf9aa31],[.669,1.29,0xf37257],[.82,1.203,0xf9d19d],[.944,1.246,0xe53a27],[.684,1.145,0xd6312b]]){
    for(let j=0;j<7;j++)petalo(x,y,j*tau/7+x*4,.083+.01*Math.sin(y*15+j*1.5),c);
    bola(x,y,.222,.028,0x934722);
    bola(x-.004,y+.006,.238,.019,0xffcc55);
  }
  const m=terminar('Bicicleta de paseo');
  m.position.set(5.58,.01,.29);
  return m;
}

function balcon(U){
  const {hoja,varilla,terminar}=taller();
  const tonos=[0x465321,0x686128,0x898439,0xc6a34b,0x819142,0xb28037];
  let semilla=205;
  function azar(){semilla=semilla*16807%2147483647;return semilla/2147483647;}
  for(const [base,largo] of [[-3.83,1.19],[-3.60,.86],[-3.45,.61],[-.3,.51],[-.58,.78],
    [1.54,.69],[1.71,.46],[3.40,.55],[3.61,1.04],[3.87,.87]]){
    let prev=[base,8.39,.54];
    for(let j=0;j<Math.round(10*largo);j++){
      const f=j/(10*largo), x=base+.071*Math.sin(j*.79+base*2),y=8.36-j*.106,z=.58+azar()*.045;
      varilla(prev,[x,y,z],.012,0x776324,f);
      prev=[x,y,z];
      for(const lado of [-1,1]){
        const a=-Math.PI/2+lado*(.47+azar()*.91);
        const l=(.228+azar()*.104)*(1-.40*f);
        hoja(x,y,z,a,l,l*.35,tonos[Math.floor(azar()*tonos.length)],f);
      }
    }
  }
  return terminar('Enredaderas',U);
}

function guirnalda(){
  const {curva,varilla,bola,terminar}=taller();
  const cable=[];
  for(let i=-5;i<=5;i++){
    const x=-.0215+i*.6283, y=5.425+.063*(i/5)**2;
    cable.push([x,y,.44]);
    if(Math.abs(i)===5)continue;
    varilla([x,y,.44],[x,y-.069,.44],.022,0x422814,0,.037);
    bola(x,y-.074,.44,.039,0xb57932,.65);
    bola(x,y-.126,.44,.048,0xffc553,1.18);
    bola(x-.005,y-.128,.466,.038,0xfff5b3,1.18);
  }
  curva(cable,.012,0x332317,24);
  return terminar('Luces de la marquesina');
}

export function ambientar(escena,U){
  tomarPapel(escena);
  const bici=rodado(), hojas=balcon(U);
  const paseo=new T.Group();
  paseo.name='Bicicleta y apoyos';
  paseo.position.copy(bici.position); bici.position.set(0,0,0);
  paseo.add(bici);
  escena.add(paseo,hojas,guirnalda());
  // Siluetas compartidas con los originales. Se apoyan delante de la pared.
  for(const m of [bici,hojas]){
    const sombra=new T.Mesh(m.geometry,new T.MeshBasicMaterial({color:0x2a160e,transparent:true,opacity:.32,
      side:T.FrontSide,depthWrite:true}));
    sombra.name='Sombra · '+m.name;
    sombra.scale.copy(m.scale); sombra.scale.z=.001;
    sombra.position.set(m.position.x+.088,m.position.y-.049,m===bici ? -.17 : .505);
    if(m===bici){
      paseo.add(sombra);
    }else{
      sombra.material.onBeforeCompile=m.material.onBeforeCompile;
      sombra.material.customProgramCacheKey=m.material.customProgramCacheKey;
      escena.add(sombra);
    }
    // Sólo el objeto recibe las pinceladas. La sombra conserva el mismo
    // movimiento que las hojas y no necesita una lectura de textura.
    pintar(m.material,m===bici ? .79 : .56);
  }
  // Sombra de contacto en el borde de la vereda, bajo las dos cubiertas.
  const mat=new T.MeshBasicMaterial({color:0x230e07,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 sitio;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsitio=position.xy;');
    s.fragmentShader='varying vec2 sitio;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 d=vec2((abs(sitio.x)-.68)*3.2,sitio.y*19.);
      diffuseColor.a=.82*(1.-smoothstep(.0,1.,dot(d,d)));
      #include <opaque_fragment>`);
  };
  const apoyo=new T.Mesh(new T.PlaneGeometry(2.1,.12),mat);
  apoyo.position.set(0,-.012,-.004);
  paseo.add(apoyo);

  // Sólo medir los controles al cambiar el encuadre. Dejar ambas ruedas
  // enteras en 4:3 y un margen debajo de Pistas en celulares apaisados.
  const boton=document.getElementById('btnHint');
  let ancho,alto,hueco,oculto;
  return (vista,rect)=>{
    if(ancho!==rect.width||alto!==rect.height||oculto!==boton.hidden){
      ancho=rect.width; alto=rect.height; oculto=boton.hidden;
      hueco=oculto ? 0 : (boton.getBoundingClientRect().bottom-rect.top+5)/alto;
    }
    const libre=vista.t-(vista.t-vista.b)*hueco;
    const escala=Math.min(1.10,(libre-.085)/1.39,(vista.r-3.86)/2.2);
    paseo.visible=escala>.67;
    if(!paseo.visible)return;
    paseo.scale.setScalar(escala);
    paseo.position.x=Math.min(5.58,vista.r-1.08*escala-.22);
  };
}

// Conservar las costuras verticales originales y su UV. Agregar vértices
// entre los dos bordes para que cada paño pueda curvarse por separado.
export function subdividir(malla,panos){
  const {position,uv}=malla.geometry.attributes;
  const filas=new Map();
  for(let i=0;i<position.count;i++){
    const y=uv.getY(i);
    if(!filas.has(y))filas.set(y,[]);
    filas.get(y)[Math.round(uv.getX(i))]=new V().fromBufferAttribute(position,i);
  }
  const p=[],tex=[],idx=[],n=8*panos;
  for(const [y,[a,b]] of [...filas].sort(([a],[b])=>a-b)){
    if(!a||!b)return;
    const fila=p.length/3;
    for(let j=0;j<=n;j++){
      const u=j/n;
      p.push(...a.clone().lerp(b,u).toArray()); tex.push(u,y);
      if(j&&fila){
        const i=fila+j;
        idx.push(i-n-2,i-1,i,i-n-2,i,i-n-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  g.setIndex(idx); malla.geometry=g;
}

export const lona=`
  float kv = clamp((uArr-position.y)/max(.001,uArr-uAb),0.,1.);
  float tiempoPapel=floor(uT*12.)/12.;
  float ola = sin(tiempoPapel*1.1+position.x*.9)*.6+sin(tiempoPapel*2.3+position.x*2.1)*.4;
  float viento = (1.-uQuieto)*(.58+.42*uDetalle)*ola;
  float ribete = 6.2831853*uv.x*uPanos;
  float curva = .5-.5*cos(ribete);
  float libre = kv*kv;
  transformed.z += kv*.049*curva + libre*.078*viento;
  transformed.y += kv*.032*(curva-.6) + libre*.044*viento;
  vPliegue = kv*(.28*sin(ribete)+.14*(curva-.6)+.077*viento);
`;
export const lamparas=`
  // Proyectar al plano del cable para centrar la luz aun con paralaje.
  vec3 rayo = cameraPosition - vMundo;
  vec2 d = vMundo.xy+rayo.xy*((.44-vMundo.z)/rayo.z)+vec2(.0215,0.);
  float col = clamp(floor(.5+d.x/.6283),-4.,4.);
  d -= vec2(col*.6283,5.299+.063*col*col/25.);
  d *= vec2(4.7,6.);
  outgoingLight+=vec3(.30,.123,.023)*pow(max(0.,1.-dot(d,d)),3.);
`;
