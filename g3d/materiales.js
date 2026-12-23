// Témpera, aluminio y barniz sobre la maqueta. La malla y las UV se conservan.
// Los cuatro canales se preparan una vez por geometría, nunca por cuadro.
import * as T from 'three';
import { pincel } from './tempera.js';
const paso=T.MathUtils.smoothstep;
const barniz={mate:.30,alfajor:.13,pava:.78,pinguino:.68,radio:.53,maquina:.38,
  balero:.38,joystick:.33,subte:.5,bondi:.47,chupetin:.88,caramelo:.65,
  bombo:.21,casete:.27,bandoneon:.27,pelota:.12,envuelto:.08,ancho:.13};

function relieve(g) {
  const p=g.attributes.position, n=g.attributes.normal, ix=g.index;
  if (!ix) return null;
  const peso=new Float32Array(p.count), grado=new Uint16Array(p.count);
  // En una hendidura, las aristas vecinas se alzan respecto al plano tangente.
  function arista(a,b) {
    const x=p.getX(b)-p.getX(a), y=p.getY(b)-p.getY(a), z=p.getZ(b)-p.getZ(a);
    const d=x*x+y*y+z*z;
    if (d<1e-12) return;
    peso[a]+=(n.getX(a)*x+n.getY(a)*y+n.getZ(a)*z)/Math.sqrt(d);
    grado[a]++;
  }
  for (let j=0;j<ix.count;j+=3) {
    const a=ix.getX(j),b=ix.getX(j+1),c=ix.getX(j+2);
    arista(a,b); arista(b,c); arista(c,a);
  }
  for (let j=0;j<p.count;j++) peso[j]/=grado[j]||1;
  return peso;
}

export function prepararAcabado(g,tipo) {
  if (g.hasAttribute('acabado')) return;
  const p=g.attributes.position, color=g.attributes.color;
  if (!g.boundingBox) g.computeBoundingBox();
  const {min,max}=g.boundingBox, profundidad=relieve(g);
  const canales=new Uint8Array(p.count*4);
  for(let i=0;i<p.count;i++) {
    const h=(p.getY(i)-min.y)/Math.max(1e-6,max.y-min.y);
    const x=(p.getX(i)-min.x)/Math.max(1e-6,max.x-min.x);
    let metal=0, vidrio=0, laca=barniz[tipo]||0;
    switch(tipo) {
      case 'sifon': metal=paso(h,.688,.731); vidrio=1-metal; break;
      case 'mate': metal=paso(h,.56,.62); laca=.16; break;
      case 'damajuana': vidrio=paso(h,.41,.50)*(1-paso(h,.82,.91)); break;
      case 'pava': metal=.47*(1-paso(h,.6,.72)); break;
      case 'joystick': metal=paso(h,.32,.39)*(1-paso(h,.54,.62)); break;
      case 'maquina': metal=.67*paso(h,.29,.43)*(1-paso(h,.60,.68)); laca*=1-paso(h,.55,.69); break;
      case 'radio': metal=.20*(1-paso(h,.56,.72)); break;
      case 'subte': metal=.86; break;
      case 'bandoneon': metal=.4*paso(Math.abs(h-.5),.27,.34); break;
      case 'chupetin': laca*=paso(h,.26,.38); break;
      case 'envuelto': laca+=.58*(1-paso(Math.hypot(x-.5,h-.46),.09,.18)); break;
      case 'caja': laca=.34*(1-paso(Math.abs(x-.5),.09,.16))*paso(h,.60,.75); break;
      case 'detalle': {
        const r=color.getX(i), verde=color.getY(i), azul=color.getZ(i);
        metal=r>.47 && verde>.16 && verde<r*.79 && azul<verde*.62 ? .86 : .04;
        laca=.15;
        break;
      }
    }
    // La base recibe menos luz difusa. El oscurecimiento está ligado al
    // modelo y no a la pantalla, para que no flote al levantarlo.
    const surco=profundidad ? T.MathUtils.clamp(profundidad[i]*1.52,-.13,.45) : 0;
    const tono=(1-.27*(1-paso(h,0,.15)))*(1-surco);
    const j=4*i;
    canales[j]=metal*255; canales[j+1]=vidrio*255;
    canales[j+2]=laca*255; canales[j+3]=tono*218;
  }
  g.setAttribute('acabado',new T.BufferAttribute(canales,4,true));
}

// Una sola variante para todos los acabados. La ventana y el rebote del
// mostrador emplean la normal y el ojo reales de la cámara de cada estante.
export function iluminarProducto(s) {
  const datos='varying vec4 vAcabado; varying vec3 vOjo; varying vec3 vPapel;\n';
  s.vertexShader='attribute vec4 acabado;\n'+datos+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vOjo=-mvPosition.xyz;
    vPapel=position;
    vAcabado=acabado;
  `);
  // Sólo las piezas auxiliares usan color por vértice. La ilustración de
  // cada GLB mantiene las mismas texturas, luz y brillo del prototipo.
  s.fragmentShader='#ifdef USE_COLOR\n'+pincel(s)+'#endif\n'+datos+'uniform vec3 uL; uniform vec2 uTono; varying vec3 vNm;\n'+
    s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 N=normalize(vNm), V=normalize(vOjo);
      float metal=vAcabado.x, vidrio=vAcabado.y, laca=vAcabado.z;
      #ifdef USE_COLOR
        float marca=fibraDePapel(vPapel*6.8);
        // La témpera deja la base visible en los pliegues. El metal de
        // las hebillas y los aros devuelve la luz en pequeños martillados.
        outgoingLight*=1.+.83*marca;
        vec3 canto=vec3(.94,.61,.295);
        outgoingLight=mix(outgoingLight,canto,.48*smoothstep(.29,.81,marca));
        vec2 golpe=clamp(vec2(dFdx(marca),dFdy(marca)),vec2(-.49),vec2(.49));
        N=normalize(N+vec3(golpe*(.14+.45*metal),0.));
      #endif
      vec3 H=normalize(uL+V);
      float capa=min(1.,metal+vidrio+laca);
      float frente=clamp(dot(N,V),0.,1.);
      float orilla=(1.-frente)*(1.-frente);
      float sol=max(dot(N,uL),0.);
      float rebote=max(0.,-N.y);
      vec3 pigmento=outgoingLight;
      vec3 luz=vec3(.46,.443,.46)+vec3(.82,.78,.703)*sol;
      luz+=vec3(.18,.083,.034)*rebote + vec3(.05,.075,.097)*max(N.x,0.);
      outgoingLight*=luz*vAcabado.w*(255./218.);
      // La fibra y los golpes de la chapa desaparecen progresivamente
      // antes de que su tamaño baje del píxel.
      vec2 grano=(vPapel.xy+vPapel.z*vec2(.41,.27))*740.;
      float cerca=1.-smoothstep(1.,3.5,length(fwidth(grano)));
      float pulso=sin(grano.x*.79+sin(grano.y*.57))*sin(grano.y*1.15+grano.x*.31)*cerca;
      outgoingLight*=1.+.065*pulso;
      vec3 R=reflect(-V,N);
      float anchura=.26-.15*capa;
      float nx=R.x+.59-.12*R.y+.038*pulso;
      float margen=min(.11,fwidth(nx)*.45);
      float corte=1.-smoothstep(anchura*.32,anchura+margen,abs(nx));
      corte*=smoothstep(-.53,.11,R.y)*(1.-smoothstep(.69,.96,R.y));
      float filamento=1.-smoothstep(.012,.064+margen,abs(nx-.205));
      float destello=pow(max(dot(N,H),0.),mix(12.,68.,capa));
      float rasante=orilla*smoothstep(.08,.48,frente)*max(.0,N.y*.45-N.x);
      vec3 tibio=vec3(1.,.84,.57);
      vec3 chapa=mix(tibio,vec3(.64)+pigmento*.48,metal);
      float brillo=destello*(.035+metal*.48+vidrio*.32+laca*.19);
      brillo+=corte*(.018+.182*metal+.27*vidrio+.049*laca);
      brillo+=filamento*smoothstep(-.86,.32,R.y)*(.14*vidrio+.082*metal);
      // El reborde opuesto recoge el azul del cielo, sin transparencia.
      outgoingLight+=chapa*brillo*(1.+pulso*.19)+tibio*rasante*(.17+.31*metal);
      outgoingLight+=vec3(.215,.308,.357)*orilla*max(0.,N.x)*(.042+capa*.265);
      outgoingLight+=vec3(.036,.084,.058)*vidrio*max(0.,-N.y+.24*N.x);
      float grisT=dot(outgoingLight,vec3(.2126,.7152,.0722));
      outgoingLight=mix(vec3(grisT),outgoingLight,uTono.y)*uTono.x;
      #include <opaque_fragment>`);
}

// Sombra sobre el piso inclinado. El núcleo respeta la huella de la base,
// la penumbra se extiende hacia la derecha. El bondi apoya sobre dos ruedas.
const bases={chupetin:.06,mate:.64,sifon:.76,radio:.81,alfajor:.66,pinguino:.72,subte:.68,
  casete:.86,balero:.68,bandoneon:.59,caramelo:.65,joystick:.97,bondi:.15};
export function sombraProducto(tipo) {
  const m=new T.MeshBasicMaterial({color:0x240f08,transparent:true,depthWrite:false,
    toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  const base={value:new T.Vector3(bases[tipo]||.87,tipo==='bondi' ? .215 : 0,0)};
  m.userData.base=base;
  m.onBeforeCompile=s=>{
    s.uniforms.uBase=base;
    s.vertexShader='varying vec2 vPlanta;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvPlanta=uv-.5;');
    s.fragmentShader='uniform vec3 uBase; varying vec2 vPlanta;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=vPlanta;
      vec2 d=vec2(abs(p.x)-uBase.y,p.y+.04)/vec2(.036+.32*uBase.x,.18);
      p.x=(p.x-.064-p.y*.18)/.405;
      p.y=(p.y-.04)/.425;
      float contacto=1.-smoothstep(.15,1.,dot(d,d));
      float ambiente=1.-smoothstep(.01,1.,dot(p,p));
      diffuseColor.a*=min(1.,.62*ambiente+.82*contacto*(1.-uBase.z));
      #include <opaque_fragment>`);
  };
  return m;
}
