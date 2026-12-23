// Luz de tarde. Trabajamos en color lineal, antes de la conversión a sRGB.
// La copa se calcula una vez como un mapa de transmisión de luz de un canal.
import * as T from 'three';

export function copa() {
  const n = 256, opacidad = new Uint8Array(n*n);
  let semilla = 2945;
  const azar = () => ((semilla = Math.imul(semilla,1664525)+1013904223 >>> 0) / 4294967296);
  function hoja(x,y,r,l,a) {
    const c=Math.cos(a), s=Math.sin(a), d=Math.ceil(1.6*l);
    for(let j=-d;j<=d;j++) for(let i=-d;i<=d;i++){
      const u=(c*i+s*j)/l, v=(s*i-c*j)/r;
      const peso=1-T.MathUtils.smoothstep(u*u+v*v,.14,2.42);
      if(peso<=0) continue;
      const k=((Math.round(x)+i+n)%n)+n*((Math.round(y)+j+n)%n);
      opacidad[k]+=Math.round((255-opacidad[k])*.78*peso);
    }
  }
  for(let rama=0;rama<16;rama++){
    const a=azar()*6.28, x=azar()*n, y=azar()*n;
    for(let i=0;i<16;i++){
      const t=azar()*6.28, radio=azar()*39;
      hoja(x+radio*Math.cos(t),y+radio*Math.sin(t),4+azar()*4,10+azar()*6,a+t*.6);
    }
  }
  const tex = new T.DataTexture(opacidad,n,n,T.RedFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return {value:tex};
}

// La sombra comparte reloj y dirección del viento con la lona. Sincronizamos
// también el modo sin movimiento, que mantiene fija la luz de la fachada.
export const luzCalle = `
  vec2 p = vMundo.xy + vec2(.38,-.35)*vMundo.z;
  float tSol = uT*(1.0-uQuieto);
  float grano = .86;
  float nube = 0.;
  if (uDetalle > .001) {
    p += uDetalle * vec2(.074,.029) * (sin(tSol*1.1+p.x*.9)*.6+sin(tSol*2.3+p.x*2.1)*.4);
    vec2 uvExtra = (p*vec2(.149,.161)+vec2(.23,.53)).yx;
    grano = mix(.86, .72+.28*texture2D(uCopa,uvExtra*1.73).r, uDetalle);
    float n = (vMundo.x-uNube)*.2;
    nube = uDetalle * exp(-n*n) * (.6+.4*sin(vMundo.y*.35+uNube*.2));
  }
  float copa = texture2D(uCopa,p*vec2(.149,.161)+vec2(.23,.53)).r * grano;
  float lado = smoothstep(2.85,6.6,abs(vMundo.x));
  float alto = smoothstep(6.0,7.4,vMundo.y);
  float alrededor = max(lado,alto);
  float sol = 1.0 - smoothstep(-4.,8.,p.x-.41*p.y);
  vec3 luz = mix(vec3(.91,.895,.91),vec3(1.105,1.036,.934),sol);
  luz *= 1. - .095*nube;
  luz *= mix(vec3(1.),vec3(.51,.59,.68),copa*(.14+.86*alrededor));
  // La luz del cielo entra en la sombra de la marquesina.
  float oclusion = smoothstep(5.04,5.58,vMundo.y)*(1.-smoothstep(5.62,5.9,vMundo.y));
  luz *= 1. - .22*oclusion*(1.-lado);
  vec3 pigmento = outgoingLight;
  float gris = dot(pigmento,vec3(.2126,.7152,.0722));
  outgoingLight = mix(pigmento,vec3(gris),alrededor*.20)*luz*(1.-alrededor*.21);
  outgoingLight += vec3(.006,.005,.005)*alrededor;
`;

export function luzEstante() {
  return {
    uMarco: {value:new T.Vector4()},
    uListones: {value:new T.Vector2(-1,-1)},
    uBultos: {value:Array.from({length:9},()=>new T.Vector4())},
    uDestino: {value:-2},
    uApertura: {value:-2}
  };
}

// Una proyección blanda por objeto en la trasera, sin pasadas de sombras.
// Los dos bordes inferiores se miden desde la base del cubículo. -1 indica un estante ausente.
export function iluminarFondo(mat, luz) {
  const base=mat.onBeforeCompile, clave=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>clave+'luzFondo';
  mat.onBeforeCompile=s=>{
    base(s);
    Object.assign(s.uniforms,luz);
    s.fragmentShader = `
      uniform vec4 uMarco;
      uniform vec2 uListones;
      uniform vec4 uBultos[9];
      uniform float uDestino;
      uniform float uApertura;
    ` + s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 local = vMundo.xy - uMarco.xy;
      vec2 uvCaja = clamp(local/uMarco.zw,0.,1.);
      float junta = min(min(local.x,uMarco.z-local.x),min(local.y,uMarco.w-local.y));
      float techo = 1.-smoothstep(0.,.072,uMarco.w-local.y);
      float penumbra = 0.;
      for(int j=0;j<9;j++){
        vec4 b=uBultos[j];
        if (b.z<.001) continue;
        vec2 d=local-b.xy;
        // La penumbra se ensancha a medida que sube la proyección.
        float altura=clamp(d.y/b.w,0.,1.);
        d.x -= b.z*.19+max(d.y,0.)*.25;
        d.y -= b.w*.42;
        d/=b.zw*vec2(.46+.10*altura,.53)+vec2(.007);
        penumbra=max(penumbra,(1.-.30*altura)*(1.-smoothstep(.27,1.58,dot(d,d))));
      }
      float sol=1.-smoothstep(.05,1.3,uvCaja.x+.37*(1.-uvCaja.y));
      vec3 rebote=mix(vec3(.883,.866,.87),vec3(1.109,1.061,.98),sol);
      rebote*=1.-.15*(1.-smoothstep(.004,.044,junta))-.09*techo;
      outgoingLight*=rebote*mix(vec3(1.),vec3(.48,.39,.36),penumbra);
      // La sombra se desvanece hacia abajo sin interponer geometría delante del producto.
      vec2 bajo = uListones - local.y;
      vec2 sombra = smoothstep(vec2(-.022), vec2(.0), bajo)
                  * (1. - smoothstep(vec2(.0), vec2(.058), bajo));
      outgoingLight *= mix(vec3(1.), vec3(.59,.49,.41), max(sombra.x,sombra.y));
      float sitio=1.-smoothstep(.022,.077,abs(local.x-uDestino));
      outgoingLight=mix(outgoingLight,vec3(1.,.70,.24),.48*sitio*(1.-uvCaja.y));
      // Penumbra ancha y suave en la unión de la balda al soltar.
      vec2 huella=vec2((local.x-uDestino)/.074,(local.y-.051)/.024);
      outgoingLight*=1.-.38*(1.-smoothstep(.10,1.55,dot(huella,huella)));
      float rayo=1.-smoothstep(0.,.06,abs(vMundo.y-uApertura));
      outgoingLight+=vec3(.14,.086,.032)*rayo;
      #include <opaque_fragment>`);
  };
}
