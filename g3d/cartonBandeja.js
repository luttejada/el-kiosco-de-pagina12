// Bandeja de las ventas. Unidades de maqueta: el frente mide una unidad.
// El atlas es el dibujo original de la bandeja. Cada panel tiene sus propias
// coordenadas de textura, dos láminas, pliegues y una onda de papel entre ellas.
import * as T from 'three';

export const ALTO = .164, FONDO = .586, ESPESOR = .032;
export const CAPACIDAD = 12;
const media = FONDO / 2;
const arte = new URL('../skin/', import.meta.url);
export async function prepararCarton() {
  const carga = new T.TextureLoader();
  const [papel, rotulo] = await Promise.all([
    carga.loadAsync(new URL('img/juego/bandeja_atras.webp', arte).href),
    new T.ImageLoader().loadAsync(new URL('pizarra/festejo/filete.svg', arte).href)
  ]);
  // El SVG original tiene viewBox sin tamaño intrínseco. Darle una
  // resolución explícita para que WebGL pueda muestrear también sus mipmaps.
  const soporte=document.createElement('canvas');
  soporte.width=768; soporte.height=174;
  soporte.getContext('2d').drawImage(rotulo,0,0,768,174);
  const filete=new T.CanvasTexture(soporte);
  papel.colorSpace = filete.colorSpace = T.SRGBColorSpace;
  papel.anisotropy = filete.anisotropy = 4;
  const sombras = Array.from({length: CAPACIDAD}, () => new T.Vector4());
  const mat = new T.MeshBasicMaterial({map:papel, side:T.DoubleSide, toneMapped:false});
  mat.customProgramCacheKey = () => 'bandeja-kraft';
  mat.onBeforeCompile = s => {
    s.uniforms.uFilete = {value:filete};
    s.uniforms.uPiezas = {value:sombras};
    const vary = 'varying vec3 vCaja; varying vec2 vCorte;\n';
    s.vertexShader = vary + 'attribute vec2 corte;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCaja = position; vCorte = corte;');
    s.fragmentShader = vary + 'uniform sampler2D uFilete; uniform vec4 uPiezas[' + CAPACIDAD + '];\n' +
      s.fragmentShader.replace('#include <map_fragment>', `
        vec4 kraft = texture2D(map,vMapUv);
        vec3 tinta = kraft.rgb;
        float clase = vCorte.x;
        if(clase < .5) {
          vec2 st = vec2(vCaja.x/.845+.5, (vCaja.y-.012)/.139);
          vec4 trazo = texture2D(uFilete,st);
          float pincel = dot(kraft.rgb,vec3(.48,.65,.44));
          tinta = mix(tinta,trazo.rgb*(.76+.56*pincel),trazo.a*.96);
          tinta *= .64+.36*smoothstep(.0,.024,vCaja.y);
          // La sombra bajo la hoja superior y el centro más oscuro de
          // cada canal se leen incluso cuando el canto mide dos píxeles.
          tinta *= 1.-.31*smoothstep(.147,.162,vCaja.y);
        } else if(clase < 2.5) {
          // Proyecciones cortas sobre el suelo y los tabiques de cartón.
          float sombra=0.;
          float suelo=1.-step(1.5,clase);
          for(int j=0; j<${CAPACIDAD}; ++j) {
            vec4 b=uPiezas[j];
            if(b.z<.001) continue;
            vec2 d = vCaja.xz-b.xy;
            if(suelo>.5) {
              vec2 huella = d/(vec2(b.z)*vec2(.68,.61)+.012);
              vec2 difusa = (d-vec2(.21,-.24)*b.w)/(b.z*.86+.031);
              sombra=max(sombra,.72*(1.-smoothstep(.20,1.62,dot(huella,huella)))+
                                .44*(1.-smoothstep(.0,1.7,dot(difusa,difusa))));
            } else {
              vec2 mancha = (d-vec2(.16,-.38)*b.w)/(b.z*.82+.06);
              sombra=max(sombra,.47*(1.-smoothstep(.04,2.7,dot(mancha,mancha)))*
                (1.-smoothstep(.12,b.w+.17,vCaja.y)));
            }
          }
          float esquina = min(.475-abs(vCaja.x),.268-abs(vCaja.z));
          float oclusion = mix(vCaja.y,esquina,suelo);
          tinta *= (1.-min(.85,sombra))*(.62+.38*smoothstep(.0,.046,oclusion));
        }
        diffuseColor.rgb *= tinta*vCorte.y;
      `);
  };
  const caja = new T.Mesh(paneles(),mat);
  caja.name = 'Bandeja de cartón corrugado';
  // Un pliegue interior sostiene la fila de atrás cuando hay dos hileras.
  // Usa el mismo papel y las mismas proyecciones que la base.
  const escalon = new T.BoxGeometry(.95,1,.261);
  const uv=escalon.getAttribute('uv'), p=escalon.getAttribute('position'), cortes=[];
  for(let i=0;i<p.count;i++){
    p.setXYZ(i,p.getX(i),p.getY(i)+.5,p.getZ(i)-.134);
    const tapa=escalon.attributes.normal.getY(i)>.5;
    cortes.push(tapa?1:3,tapa?1.18:.56);
    uv.setXY(i,(55+uv.getX(i)*310)/420,1-(tapa?204-uv.getY(i)*52:288-uv.getY(i)*48)/300);
  }
  escalon.setAttribute('corte',new T.Float32BufferAttribute(cortes,2));
  const pliegue=new T.Mesh(escalon,mat);
  const base=escalon.clone();
  base.translate(0,0,.266);
  const apoyoFrente=new T.Mesh(base,mat);
  caja.add(pliegue,apoyoFrente);
  return {caja,sombras,pliegue,apoyoFrente};
}

function paneles() {
  const pos=[], uv=[], corte=[], idx=[];
  function punto(x,y,z,u,v,t,k) {
    pos.push(x,y,z);
    uv.push(u/420,1-v/300);
    corte.push(t,k);
  }
  // Cada sección une dos perfiles sucesivos con una tira de triángulos.
  function unir(i) {
    if(!i) return;
    const j=pos.length/3-2;
    idx.push(j-2,j-1,j,j,j-1,j+1);
  }
  for(let i=0;i<=1;i++) {
    for(const j of [0,1]) punto(i-.5,.0,(j-.5)*FONDO,60+300*i,146+52*j,1,1.37);
    unir(i);
  }
  for(let lado=0;lado<4;lado++){
    const c=Math.round(Math.cos(lado*Math.PI/2)), s=Math.round(Math.sin(lado*Math.PI/2));
    const ancho = c ? 1 : FONDO - ESPESOR*1.92;
    const d = c ? media : .5;
    const n = c ? 27 : 15;
    function tira(fn, pasos=n*2) {
      for(let i=0;i<=pasos;i++) {
        const u=i/pasos, a=u*n*2*Math.PI;
        const altura=ALTO+.0014*Math.sin(a*.37)+.0008*Math.cos(a*1.45+lado);
        // La ondulación de la fibra continúa alrededor de todo el pliegue.
        const x=(u-.5)*ancho;
        function put(prof,y,U,V,clase,luz) {
          const z=d-prof;
          const junta=clase===3 && y>.14;
          punto(c*x+s*z,y,c*z-s*x,U,junta?236:V,clase,luz);
        }
        fn(put,u,altura,a);
        unir(i);
      }
    }
    // Cara exterior: la cinta de la esquina derecha ya está en la textura.
    tira((put,u,h,a)=>{
      const k=[1.03,.72,.71,.88][lado]*(1-.16*Math.pow(Math.abs(u*2-1),16));
      put(.0006*Math.sin(a*.35),.004,10+400*u,293,lado?3:0,k*.94);
      put(0,h-.003,10+400*u,236,lado?3:0,k);
    });
    tira((put,u,h)=>{
      put(0,.005,11+398*u,292,3,.68);
      put(.005,0,11+398*u,295,3,.39);
    });
    tira((put,u,h)=>{
      put(ESPESOR,.0,55+310*u,204,2,.84);
      put(ESPESOR,h-.002,55+310*u,144,2,[.87,1.48,1.03,.93][lado]);
    });
    // Labios doblados de ambas hojas y fondo oscuro de los canales.
    for(const [p,q,dy,ey,k] of [[0,.002,-.003,.001,.94],[.002,.005,.001,0,1.12],
      [.005,.005,0,-.011,.18],[.005,ESPESOR-.004,-.011,-.011,.028],
      [ESPESOR-.004,ESPESOR-.004,-.011,.0,.16],[ESPESOR-.004,ESPESOR,.0,-.002,.96]]){
      tira((put,u,h,a)=>{
        const luz=k*(1.42+.19*Math.sin(a*.23));
        put(p,h+dy,16+388*u,226,3,luz);
        put(q,h+ey,16+388*u,227,3,luz);
      });
    }
    // Papel sinuoso real. El canto sigue teniendo relieve con la cámara alta.
    for(const [p,q,dy,ey,k] of [[-1,-1,-.011,0,.22],[-1,1,0,0,2.02],[1,1,0,-.011,.16]]){
      tira((put,u,h,a)=>{
        const onda=ESPESOR*.5+.0105*Math.sin(a+.18*Math.sin(a*.19));
        const luz=k*(.97+.19*Math.cos(a));
        put(onda+p*.0023,h+dy,16+388*u,226,3,luz);
        put(onda+q*.0023,h+ey,16+388*u,226,3,luz);
      },n*9);
    }
    // Pestañas verticales de las esquinas.
    if(c) for(const fin of [-1,1]) {
      for(let i=0;i<=1;i++){
        const x=c*fin*(.5-i*.024);
        punto(x,.0,c*(media+.0007),i?13:6,291,3,.71);
        punto(x,ALTO,c*(media+.001),i?13:6,235,3,1.01);
        unir(i);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [nombre,datos,n] of [['position',pos,3],['uv',uv,2],['corte',corte,2]])
    g.setAttribute(nombre,new T.Float32BufferAttribute(datos,n));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
