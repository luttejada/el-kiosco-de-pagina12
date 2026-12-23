// Accesorios y poses de la vidriera. Se preparan una vez por producto.
// El arte de las caras y los perfiles proviene de los GLB originales.
import * as T from 'three';
import { corrugado } from './tempera.js';

const centro = new T.Vector3();
function apoyar(geo) {
  geo.computeBoundingBox();
  geo.boundingBox.getCenter(centro);
  geo.translate(-centro.x, -geo.boundingBox.min.y, -centro.z);
  geo.computeBoundingSphere();
}

// Los GLB usan posiciones cuantizadas. Llevarlas a las mismas unidades
// antes de modelar y antes de aplicar el espesor del borde de selección.
export function preparar(tipo, objeto) {
  const geo = objeto.geometry, src = geo.attributes.position;
  const pos = new T.BufferAttribute(new Float32Array(src.count * 3), 3);
  const v = new T.Vector3();
  for (let i = 0; i < src.count; i++) {
    v.fromBufferAttribute(src, i).applyMatrix4(objeto.matrixWorld);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.setAttribute('position', pos);
  geo.attributes.normal.applyNormalMatrix(new T.Matrix3().getNormalMatrix(objeto.matrixWorld));
  apoyar(geo);
  if (tipo === 'vinilo' || tipo === 'caramelo' || tipo === 'maquina') {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      // Guardar el disco lateral dentro de la funda; el que asoma se modela aparte.
      if (tipo === 'vinilo' && x > .030) {
        pos.setX(i, .030);
        // Reproyectar también la tinta para que la etiqueta del disco
        // original no se estire sobre las últimas caras de la tapa.
        geo.attributes.uv.setX(i, .708);
      }
      // Acortar solamente el papel retorcido de los extremos.
      if (tipo === 'caramelo' && Math.abs(x) > .033)
        pos.setX(i, Math.sign(x) * (.033 + (Math.abs(x) - .033) * .43));
      // Hacer salir más papel del carro, manteniendo el 12 en proporción.
      if (tipo === 'maquina') pos.setY(i, y + .023 * T.MathUtils.smoothstep(y, .076, .087));
    }
    // Las normales cuantizadas no tienen precisión para acumular áreas pequeñas.
    if (tipo !== 'vinilo') {
      geo.deleteAttribute('normal');
      geo.computeVertexNormals();
    }
    apoyar(geo);
  }
  if (tipo === 'bandoneon' || tipo === 'empanada') {
    geo.rotateZ(Math.PI / 2);
    apoyar(geo);
  }
  return { geo, detalle: accesorios(tipo) };
}

// Distancias en milésimas de unidad. Todas las piezas de detalle de un modelo
// se funden en una sola geometría con colores por vértice compartida entre copias.
function accesorios(tipo) {
  const p = [], n = [], col = [];
  const oro = 0xd5923e, luz = 0xffdc8b, cuero = 0x612c1f, tinta = 0x2d1920;
  function sumar(g, color, x, y, z, rz = 0) {
    if (rz) g.rotateZ(rz);
    g.translate(x,y,z);
    const a = g.attributes, c = new T.Color(color);
    const index = g.index;
    for (let j = 0; j < (index ? index.count : a.position.count); j++) {
      const i = index ? index.getX(j) : j;
      p.push(a.position.getX(i)*.001, a.position.getY(i)*.001, a.position.getZ(i)*.001);
      n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      if (a.color)c.fromBufferAttribute(a.color,i);
      // El bisel recoge el desgaste del corte. Se conserva la silueta y
      // el centro original incluso en las placas más finas.
      const roce=g.type==='ExtrudeGeometry' && Math.abs(a.normal.getZ(i))>.12 &&
        Math.abs(a.normal.getZ(i))<.98 ? .23+.14*Math.sin(2.8*i) : 0;
      const f=.95+.09*Math.sin(i*9.7);
      col.push(c.r*f+.54*roce,c.g*f+.28*roce,c.b*f+.097*roce);
    }
    g.dispose();
  }
  function placa(w,h,d,c,x,y,z,r=1,ang=0) {
    const u=w/2, v=h/2, b=Math.min(.9,r/2,d/4);
    const s=new T.Shape();
    s.moveTo(-u+r,-v); s.lineTo(u-r,-v); s.quadraticCurveTo(u,-v,u,-v+r);
    s.lineTo(u,v-r); s.quadraticCurveTo(u,v,u-r,v);
    s.lineTo(-u+r,v); s.quadraticCurveTo(-u,v,-u,v-r);
    s.lineTo(-u,-v+r); s.quadraticCurveTo(-u,-v,-u+r,-v);
    const g=new T.ExtrudeGeometry(s,{depth:d-2*b, bevelThickness:b, bevelSize:b, bevelSegments:1,curveSegments:3});
    sumar(g,c,x,y,z-d/2+b,ang);
  }
  function disco(r,d,c,x,y,z) {
    sumar(new T.CylinderGeometry(r,r,d,36).rotateX(Math.PI/2),c,x,y,z);
  }
  function aro(r,t,c,x,y,z) {
    sumar(new T.TorusGeometry(r,t,5,32),c,x,y,z);
  }
  function remache(x,y,z,r,c=oro) {
    sumar(new T.SphereGeometry(r,9,6).scale(1,1,.58),c,x,y,z);
  }
  function costura(x,y,z,w,paso,c) {
    for (let j=0;j+paso*.56<w;j+=paso)
      placa(paso*(.55+.048*Math.sin(2*j)),.85,.6,c,x+j+paso*.28,y+.23*Math.sin(j*1.37),z,.23,.097*Math.cos(j));
  }
  function curva(puntos,r,c) {
    const linea = new T.CatmullRomCurve3(puntos.map(v=>new T.Vector3(...v)));
    sumar(new T.TubeGeometry(linea,puntos.length*4,r,7,false),c,0,0,0);
  }
  switch(tipo) {
    case 'caramelo': {
      // Faja de papel dorado y estrella troquelada para el comodín.
      for(const lado of [-1,1]) {
        placa(5,30,3,0xdd973c,lado*22,64,24,1,lado*.06);
        placa(1.4,29,2,0xffea9f,lado*23,64,26,0.5,lado*.06);
      }
      disco(17.6,3,0x98351c,0,64,24);
      aro(16.7,1.5,oro,0,64,26);
      const estrella=new T.Shape();
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5, r=i%2?6.7:14.3;
        estrella[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
      }
      estrella.closePath();
      sumar(new T.ExtrudeGeometry(estrella,{depth:1,bevelThickness:.6,bevelSize:.7,bevelSegments:1}),0xffe699,0,63,27);
      break;
    }
    case 'vinilo':
      disco(48,4,0x231b20,0,113,-9);
      // Reflejo en abanico sobre los surcos, por debajo de la etiqueta.
      const surcos=new T.RingGeometry(19,46.8,80,1);
      const desde=col.length;
      sumar(surcos,0x231c22,0,113,-6.96);
      for (let j=desde;j<col.length;j+=3) {
        const a=Math.atan2(p[j+1]-.113,p[j]);
        const haz=Math.pow(Math.abs(Math.cos(a-2.22)),20);
        const bis=Math.pow(Math.abs(Math.cos(a-.97)),55);
        col[j]   += .142*haz+.05*bis;
        col[j+1] += .107*haz+.045*bis;
        col[j+2] += .117*haz+.035*bis;
      }
      for (const r of [24,30,36,42,47]) aro(r,.75,r===47 ? 0x976043 : 0x543633,0,113,-6.7);
      disco(18,1,0x22836c,0,113,-6);
      aro(17,1.2,oro,0,113,-5);
      disco(5,1.2,luz,0,113,-5);
      disco(2.5,1,tinta,0,113,-4);
      placa(2,99,10,0xd05820,48.3,51,0);
      break;
    case 'casete':
      // Estuche abierto, con la faja de papel plegada detrás de la cinta.
      placa(131,140,11,0x421c3b,0,76,-22,8);
      sumar(corrugado(21).scale(117,3.2,1),0xffffff,0,143.7,-15.96);
      placa(121,59,3,0x8d3775,0,111,-15,5);
      placa(121,12,2,0xf3a826,0,124,-12,2);
      placa(121,5,2,0xffda8c,0,113,-12,2);
      placa(118,2.2,2,0xdb7764,0,137,-12,1);
      placa(116,1.6,1,0x471c35,0,119,-11,0.6);
      for (const x of [-59,59]) remache(x,137,-12,2.8,luz);
      for (const x of [-35,35]) {
        aro(13.6,1,0x774220,x,48.6,9);
        aro(8.6,.9,0xffdd94,x,48.6,9);
      }
      for (const x of [-52,52]) placa(9,6,4,oro,x,100,-9,2);
      // Cinta suelta con dos bucles de diferente altura, unida al dorso.
      curva([[-46,92,-8],[-53,149,-9],[-41,174,-6],[-20,170,-8],
        [8,147,-8],[34,152,-9],[44,175,-8],[35,188,-6],[19,184,-7],[5,160,-13],[-13,94,-10]],4.3,0x47202a);
      for (const x of [-35,35]) aro(12,1.6,luz,x,48.6,10);
      break;
    case 'bandoneon':
      for (const lado of [-1,1]) {
        curva([[lado*26,12,0],[lado*37,22,0],[lado*37,48,0],[lado*27,54,0]],3,cuero);
      }
      for (const y of [24,112]) placa(58,2,58,oro,0,y,0);
      break;
    case 'pelota':
      // Peana de cartón pintado, con dos filetes y remaches.
      for (const [y,rt,rb,h,c] of [[-33,55,60,7,cuero],[-28,55,56,4,oro],[-12,53,55,29,0x176160],
         [4,57,54,5,luz],[10,56,57,7,0x984821],[14,57,57,2,oro]])
        sumar(new T.CylinderGeometry(rt,rb,h,28),c,0,y,0);
      for(let i=-3;i<=3;i++) sumar(new T.SphereGeometry(2.3,7,5),oro,54*Math.sin(i*.4),-11,54*Math.cos(i*.4));
      break;
    case 'empanada':
      // Cucurucho de papel con la esquina doblada.
      placa(73,39,44,0xbb6237,0,16,0,5);
      placa(71,29,2,0xf3c58b,0,19,23,3,-.10);
      placa(72,6,2,0xae3823,0,18,25,2,-.10);
      placa(33,19,2,0xffdfa4,22,34,26,2,.32);
      // Doblez, doble filete de tinta y la grampa de la funda.
      placa(66,1.3,1,0xcf6839,0,25,24.6,.5,-.10);
      placa(66,1.3,1,0xcf6839,0,12,24.6,.5,-.10);
      placa(30,1.4,.7,0xb74929,20,39,27.4,.5,.32);
      placa(30,1.4,.7,0xb74929,24,29,27.4,.5,.32);
      curva([[19,31,27],[19,32,28],[24,34,28],[24,35,27]],.68,0x937048);
      break;
    case 'bondi':
      placa(104,4,44,cuero,-7,89,0);
      // Parrilla recortada en cartón. Bajo la valija, el canto frontal
      // muestra las dos tapas y los huecos de la onda.
      sumar(corrugado(16).scale(103,3.85,1),0xffffff,-7,89,22.24);
      placa(83,25,38,0x9f3d22,-10,104,0,5);
      placa(79,1.2,1.7,0x67321b,-10,108,19,.51);
      placa(78,.78,1,0xde8253,-10,108.81,19.21,.34);
      for(const lado of [-1,1]) {
        // Protectores de cuero gastado y un perno de latón en cada esquina.
        for(const y of [95.25,112.65]){
          const x=-10+lado*37.1;
          placa(7.6,6.6,1.9,0x6f321e,x,y,19.2,2.1,.09*lado);
          remache(x,y,20.26,1.08,luz);
        }
      }
      curva([[-22,116,0],[-19,124,0],[-2,124,0],[1,116,0]],2.5,cuero);
      for(const x of [-36,16]) {
        placa(7,27,40.5,cuero,x,104,0);
        placa(8,7,2,oro,x,102,21);
      }
      placa(18,7,2,0xffdb95,-10,103,20);
      costura(-42,113,20,66,5,0xf1af66);
      costura(-42,95,20,66,5,0xf1af66);
      for (const x of [-36,16]) {
        aro(3.1,.82,0xfad175,x,102,22.2);
        remache(x,102,22.2,1.24,cuero);
      }
      // Tapacubos y bandas de goma, solidarios con la carrocería.
      for (const x of [-34.3,44.1]) {
        disco(13.0,13,0x36252a,x,16.5,22.4);
        aro(11.2,1.95,0x261a1c,x,16.5,29.5);
        disco(7.6,2,0xc68442,x,16.5,29.7);
        aro(7.4,.8,0xffdc9c,x,16.5,30.8);
        remache(x,16.5,30.7,3.6,0xe5d6b9);
      }
      break;
    case 'radio':
      curva([[-50,90,-10],[-44,119,-9],[-27,171,-8]],2.3,0xb9916b);
      sumar(new T.SphereGeometry(5,12,8),luz,-27,171,-8);
      // Marco fino del parlante y dial estriado, sobre la pintura original.
      aro(30.5,1.35,0xe1a454,-31,51.2,26.6);
      aro(29,.62,0x713e21,-31,51.2,27.1);
      disco(11.6,3,0x813816,42.4,32.7,26.4);
      disco(9.6,2,0xd6953d,42.4,32.7,28.4);
      aro(9.5,1.2,0xf6c778,42.4,32.7,29);
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8;
        remache(42.4+Math.cos(a)*10.75,32.7+Math.sin(a)*10.75,28,.93,oro);
      }
      placa(2,8,1.4,0x502616,44.4,35.7,29.7,.7,-.52);
      remache(42.4,32.7,29.6,2,0xffebac);
      break;
    case 'balero': {
      // El volumen original pierde dos tramos de piolín en la vista lateral.
      // La hebra queda dentro de su caja de encuadre, apoyada sobre el cuerpo.
      for (const cuerda of [
        [[40,148,4],[44,146,5],[46.5,142,6],[49,136,8]],
        [[60,59,13],[61,53,12],[61.6,47,12],[61.3,42,12],[60.6,37,12]]
      ]) {
        curva(cuerda,3.9,0xdca56c);
        curva(cuerda.map(([x,y,z])=>[x-1,y+.55,z+2.6]),1.76,0xf9da9d);
      }
      break;
    }
    default: return null;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return g;
}
