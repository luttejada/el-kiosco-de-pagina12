// Piezas periféricas de Aventura. Las coordenadas son las del frente.glb.
// El hueco, la marquesina del kiosco y los objetos jugables quedan intactos.
import * as THREE from 'three';

const acabados = [
  // revoque, tela de los locales vecinos, postigos y puerta
  ['#da8d69','#d27959','#985343'], ['#68adb3','#549486','#35696f'],
  ['#93839a','#62486b','#654139'], ['#c36541','#847041','#75402c'],
  ['#348bb0','#d37442','#298492'], ['#e2b268','#48867b','#516459'],
  ['#c57779','#a54958','#69455d'], ['#9c7255','#875138','#653a24']
];
export function vestir(escena, texturas, materiales, cargador) {
  const fondos = new Map(), extras = new Map();
  let actual = -2;
  const plano = new THREE.PlaneGeometry(1,1);
  const colores = Object.entries(materiales).map(([nombre,m])=>[nombre,m,m.color.clone()]);
  function recurso(ruta) {
    if (!extras.has(ruta)) {
      const t = cargador.load(new URL(ruta,import.meta.url).href);
      t.colorSpace = THREE.SRGBColorSpace;
      extras.set(ruta,t);
    }
    return extras.get(ruta);
  }
  function crear(i) {
    const grupo = new THREE.Group();
    grupo.name = 'Barrio ' + (i+1);
    const piezas = new Map();
    function pieza(geo,map,color,x,y,z,w,h,alpha=false) {
      const key = color + '/' + (map?.uuid || '') + '/' + alpha;
      if (!piezas.has(key)) piezas.set(key,new THREE.MeshBasicMaterial({
        map,color,toneMapped:false,alphaTest:alpha ? .35 : 0,side:THREE.DoubleSide
      }));
      const m = new THREE.Mesh(geo,piezas.get(key));
      m.position.set(x,y,z); m.scale.set(w,h,1);
      grupo.add(m);
      return m;
    }
    function recorte(tex,rx=1,ry=1) {
      const t=tex.clone();
      t.flipY=true; t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.repeat.set(rx,ry);t.needsUpdate=true;
      return t;
    }
    if (i===0) {
      // Boedo. Afiches musicales de papel pegados sobre el revoque.
      const papel = recorte(texturas.revoque,.45,.38);
      for (const [x,y,giro,nombre] of [[-5.46,7.26,-.09,'bandoneon'],[-4.56,7.18,.07,'vinilo'],[4.65,7.2,-.06,'bandoneon']]) {
        pieza(plano,null,0x653e2c,x+.027,y-.036,.003,.86,1.04).rotation.z=giro;
        pieza(plano,papel,0xfff7cb,x,y,.007,.86,1.04).rotation.z=giro;
        pieza(plano,recurso('../sprites/'+nombre+'.webp'),0xffd9b2,x,y,.013,.72,.8,true).rotation.z=giro;
      }
    }
    if (i===1 || i===3) {
      // Almagro y Barracas. Cambian el aparejo, el tamaño y el color de las juntas.
      const muro=recorte(texturas.vereda,i===1 ? 1.6 : 1,i===1 ? .46 : .37);
      const pigmento=i===1?0x98ffff:0xff9b69;
      for (const x of [-5.75,5.75]) {
        pieza(plano,muro,pigmento,x,7.29,.002,4.64,1.42);
        pieza(plano,recorte(texturas.cordon,1,.8),0xf7deb4,x,6.65,.008,4.64,.11);
      }
    }
    if (i===2) {
      // San Telmo. Dos faroles de la plaza recortados por debajo de la ménsula.
      const farol=recurso('./modelo/inicio3d/h/farol.webp');
      farol.repeat.set(1,.52);farol.offset.set(0,.48);
      for (const x of [-4.05,4.65]) pieza(plano,farol,0xffedce,x,7.31,.25,.84,1.27,true);
    }
    if (i===4) {
      // La Boca. Chapas con pliegues físicos e iluminación horneada por vértice.
      const chapa=new THREE.PlaneGeometry(1,1,72,1);
      const pos=chapa.attributes.position, tintes=[];
      for(let j=0;j<pos.count;j++){
        const a=(j%73)*Math.PI/2, luz=.78+.22*Math.sin(a);
        pos.setZ(j,.019+.014*Math.cos(a));tintes.push(luz,luz,luz);
      }
      chapa.setAttribute('color',new THREE.Float32BufferAttribute(tintes,3));
      const pintura=recorte(texturas.revoque,.85,.24);
      for (const [j,x] of [-6.96,-4.61,-2.29,0,2.29,4.61,6.96].entries()){
        const alto=Math.abs(x)>3 ? 1.41 : .73;
        const m=pieza(chapa,pintura,[0xff6350,0x55c4ff,0xffcc49,0x59dba7,0xff7352,0xffc636,0x59cbff][j],
          x,8-alto/2,.001,2.36,alto);
        m.material.vertexColors=true;
      }
    }
    if(i===5) {
      // Abasto. Arcos con intradós de cartón sobre la hilera comercial.
      const arco=new THREE.RingGeometry(.78,.98,32,1,0,Math.PI);
      const ladrillo=recorte(texturas.vereda,1,.55);
      for(let j=-4;j<=4;j++){
        const x=j*1.94;
        pieza(arco,null,0x603326,x+.04,7.19,.005,1,.78);
        pieza(arco,ladrillo,0xffdda1,x,7.25,.015,1,.78);
      }
    }
    if(i===6){
      // Once. Segunda fila de toldos sobre los balcones de los comercios.
      const telas=['toldo_peluqueria','toldo_kiosco','toldo_verduleria'].map(k=>recorte(texturas[k]));
      for(let j=-3;j<=3;j++) {
        const m=pieza(plano,telas[(j+3)%3],0xffdbbe,j*2.64,7.71,.18,2.65,.56,true);
        m.rotation.x=-.52;
      }
    }
    if(i===7) {
      // Mataderos. Franja de cuero marrón, cantos gastados y herrajes de latón.
      const tira=recorte(texturas.revoque,1,.12);
      const tacha=new THREE.SphereGeometry(.044,8,6);
      const remaches=new THREE.InstancedMesh(tacha,new THREE.MeshBasicMaterial({color:0xeab973}),33);
      for(let j=0;j<33;j++)remaches.setMatrixAt(j,new THREE.Matrix4().makeTranslation((j-16)*.75,7.65,.058));
      grupo.add(remaches);
      for(let j=-4;j<=4;j++)pieza(plano,tira,0x98502b,j*3,7.65,.043,3,.45);
    }
    fondos.set(i,grupo);escena.add(grupo);
    return grupo;
  }
  return function barrio(i) {
    if (i===actual) return;
    if (fondos.has(actual)) fondos.get(actual).visible=false;
    actual=i;
    for(const [,m,color] of colores) m.color.copy(color);
    if (!acabados[i]) return;
    const [pared,tela,puerta]=acabados[i];
    // Las texturas base ya tienen pigmento. Se compensa su tono cálido en lineal.
    const tono=new THREE.Color(pared).multiply(new THREE.Color(1.25,2.65,4.5));
    for(const nombre of ['pared','revoque']) materiales[nombre].color.copy(tono);
    materiales.puerta.color.set(puerta).multiply(new THREE.Color(3.3,5.1,6.2));
    materiales.toldo_verduleria.color.set(tela).multiply(new THREE.Color(1.8,2,3));
    materiales.toldo_peluqueria.color.set(tela).multiply(new THREE.Color(1.75,2.1,2));
    (fondos.get(i) || crear(i)).visible=true;
  };
}
