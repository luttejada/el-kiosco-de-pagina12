// Un mismo papel para las piezas añadidas a mano. La foto del revoque ya
// está en la fachada. Sólo se lee su luminancia, sin volver a cargarla.
import * as T from 'three';
let pintura;
export function tomarPapel(escena) {
  pintura=escena.getObjectByName('revoque')?.material?.map;
}

export function pincel(shader) {
  // La mesa de ?sinfrente sigue funcionando sin los materiales de la calle.
  if(!pintura) return 'float fibraDePapel(vec3 p){return 0.;}\n';
  shader.uniforms.uPintura={value:pintura};
  return `
    uniform sampler2D uPintura;
    float fibraDePapel(vec3 p) {
      // Proyección oblicua en el modelo. Evitar la moldura central del
      // revoque y mantener el relieve pegado a cada elemento al moverlo.
      vec2 q=p.xy+p.z*vec2(.38,-.44);
      vec2 st=vec2(.26+q.x+.13*q.y,.037+.78*abs(fract(.74+.079*q.x-.47*q.y)-.5));
      vec3 muestra=texture2D(uPintura,st,-.48).rgb;
      return clamp(dot(muestra,vec3(3.7,3.2,0.))-2.25,-.84,.98);
    }
  `;
}

// Témpera con pequeñas roturas en los relieves donde asoma el kraft.
export function pintar(mat,escala) {
  if(!pintura)return;
  const preparar=mat.onBeforeCompile, clave=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>clave+'-tempera-'+escala;
  mat.onBeforeCompile=function(shader,renderer) {
    preparar.call(this,shader,renderer);
    const dato='varying vec3 vCartulina;\n';
    shader.vertexShader=dato+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCartulina=position*'+escala.toFixed(3)+';');
    shader.fragmentShader=dato+pincel(shader)+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float fibra=fibraDePapel(vCartulina);
      outgoingLight*=1.+.76*fibra;
      outgoingLight=mix(outgoingLight,vec3(.79,.43,.175),.55*smoothstep(.32,.86,fibra));
      #include <opaque_fragment>
    `);
  };
}

// Canto de ancho y alto unitarios, para solapas y bases cortadas. Las
// caras de papel y la onda interior se unen en una sola malla coloreada.
export function corrugado(ondas) {
  const pos=[], colores=[], indices=[];
  const kraft=[0xd28b4b,0x5b2a0d,0xe5a75c,0x4c2614,0xb66734].map(v=>new T.Color(v));
  const n=ondas*7;
  for(let i=0;i<=n;i++) {
    const u=i/n, a=u*ondas*2*Math.PI;
    const onda=.329*Math.sin(a+.16*Math.sin(a*.26));
    const y=[.5,.388,onda+.06,onda-.06,-.39,-.5];
    for(let j=0;j<5;j++) {
      const luz=j===2 ? .91+.3*Math.cos(a) : 1+.13*Math.sin(i*.71+j);
      const c=kraft[j], k=pos.length/3;
      for(let e=0;e<2;e++) {
        pos.push(u-.5,y[j+e],0);
        colores.push(c.r*luz,c.g*luz,c.b*luz);
      }
      if(i)indices.push(k-10,k-9,k,k,k-9,k+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colores,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
