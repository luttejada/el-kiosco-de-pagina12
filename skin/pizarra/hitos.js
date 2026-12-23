// Perfiles de las ocho cuadras. Todas las piezas se apoyan en y=100.
// Son recortes para el fondo del mapa y comparten el mismo contraluz.
const tinta='#263d3b', petroleo='#315857', cobre='#a44d37', oro='#edaa52',
  crema='#ffdc97', sombra='#754937', verde='#52817a', adobe='#c87948';

const papel=(color,d)=>'<path fill="'+color+'" d="'+d+'"/>';
const borde=(color,w,d)=>'<path fill="none" stroke="'+color+'" stroke-width="'+w+
  '" stroke-linejoin="round" stroke-linecap="round" d="'+d+'"/>';
const disco=(c,x,y,r)=>'<circle fill="'+c+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
const serie=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const en=(x,y,pieza)=>'<g transform="translate('+x+' '+y+')">'+pieza+'</g>';

// Frentes con vanos rebajados y luz en el canto de la abertura.
function vanos(x,y,n,paso,w,h){
  return papel(tinta,serie(n,i=>'M'+(x+i*paso)+' '+y+'q'+w/2+' -5 '+w+' 0v'+h+'h-'+w+'Z'))+
    borde(oro,1.35,serie(n,i=>'M'+(x+1.7+i*paso)+' '+(y+1)+'v'+h*.57));
}
function reloj(x,y,r){
  return disco(tinta,x,y,r+2)+disco(oro,x,y,r+1)+disco(crema,x,y,r-1)+
    borde(tinta,1.6,'M'+x+' '+(y-r*.6)+'V'+y+'l'+r*.48+' '+r*.24);
}
function farol(x,y){
  return en(x,y,
    papel(tinta,'M-4 51l2-7V19l-3-12-2-1 6-4 1-4 1 4 6 4-2 1-3 12v25l3 7Z')+
    papel(oro,'M-3 8h6L1 16h-2Z')+borde(crema,1.5,'M-2 9l1 5M-1 22v15'));
}

function boedo(){
  // Ochava de café. Dos aleros envuelven las vidrieras de la esquina.
  return papel(tinta,'M28 100V49l45-15v-5l8-4h6l3-5h13l3 5h8l8 5v5l52 16v49Z')+
    papel(adobe,'M30 100V52l43-14v62Z')+
    papel(oro,'M75 100V31l8-4h7l2-5h9l2 5h9l8 5v68Z')+
    papel(sombra,'M121 39l50 15v46h-50Z')+
    papel(cobre,'M31 58l41-12v15L31 71Zm45-18h43v20H76Zm47 5 46 14v14l-46-13Z')+
    borde(crema,2.1,'M29 51l44-15h47l51 16M74 33l7-5h9l2-5h8M75 42v16M77 63h40')+
    vanos(80,46,3,13,8,13)+
    papel(tinta,'M36 60l10-3v10l-10 3Zm17-6 13-4v12l-13 4Zm75-4 14 5v10l-14-3Zm21 7 13 4v10l-13-4Z')+
    borde(oro,1.6,'M39 61v5m17-10v6m75-9v6m21 1v5')+
    papel(petroleo,'M26 100V73l47-13h47l55 14v26Z')+
    papel(tinta,'M32 100V80l39-9v29Zm43 0V70h44v30Zm48 0V71l46 9v20Z')+
    papel(adobe,'M36 83l31-7v15l-31 5Zm43-9h36v17H79Zm48 3 38 7v11l-38-4Z')+
    papel(crema,'M36 83l16-4-16 14Zm19-4 12-3-12 13Zm24-4h12L79 87Zm15 0h18L94 89Zm33 3 14 3-14 8Z')+
    borde(tinta,2,'M52 78v17m39-24v22m12-22v22m43-13v15')+
    papel(cobre,'M27 72l46-12h47l55 13 3 8-59-11H74L24 81Z')+
    papel(crema,'M35 70l6-2-2 9-7 1Zm15-4 7-2-1 9-8 2Zm15-4 7-2v10l-9 2Zm15-2h8v10h-8Zm16 0h8v10h-8Zm16 0h8v10h-8Zm17 2 8 2 2 10-9-2Zm16 4 7 2 3 9-8-2Zm15 4 7 1 3 8-8-1Z')+
    borde(sombra,2,'M27 81l46-11h47l56 11')+
    disco(tinta,96,31,4.3)+disco(cobre,96,31,3)+disco(crema,95,30,1.3)+
    farol(26,49);
}

function almagro(){
  // Ladrillo y bandas de piedra, rosetón y campanario de aguja.
  return papel(petroleo,'M30 100V73l31-20 36 15 18-13 52 21v24Z')+
    papel(sombra,'M99 40l47 13v47H99Z')+
    papel(tinta,'M46 100V61l38-20V28l12-14 13 14v13l36 19v40Z')+
    papel(cobre,'M85 48V30h22v20l-11 5Z')+
    papel(oro,'M84 30l12-16-4 15v18h-7Z')+
    borde(tinta,1.7,'M96 10v8m-3-6h6')+
    borde(crema,1.4,'M84 30h23M84 41h23')+
    vanos(87,34,3,6.5,4,6)+
    papel(adobe,'M48 100V63l48-20 28 19v38Z')+
    papel(cobre,'M48 68h76v8H48Zm0 16h76v8H48Zm78-20 17-2v38h-17Z')+
    papel(oro,'M70 100V60l26-19 26 19v40Z')+
    papel(cobre,'M76 100V62l20-16 20 16v38Z')+
    borde(crema,1.5,'M47 64l22-6 27-19 28 20M50 73h21m48 0h22M50 83h21m48 0h22M72 63v37m47-37v37')+
    disco(crema,96,63,10)+disco(tinta,96,63,8.5)+disco(verde,96,63,6.5)+
    borde(oro,1.4,'M96 56v14m-7-7h14m-12-5 10 10m0-10-10 10')+
    disco(crema,96,63,2.4)+
    papel(crema,'M80 100V87q1-11 16-13 15 2 16 13v13Z')+
    papel(tinta,'M83 100V88q1-9 13-11 12 2 13 11v12Z')+
    borde(adobe,2.1,'M87 99V89q0-6 9-9 9 3 9 9v10M96 82v17')+
    vanos(53,73,2,9,6,26)+vanos(126,72,2,9,6,27);
}

function sanTelmo(){
  // Mercado con linterna de zinc y bóvedas de hierro.
  return papel(tinta,'M32 100V65l25-16h15q4-17 25-22l2-7h10l2 7q21 5 26 22h10l28 16v35Z')+
    papel(verde,'M75 50q6-17 29-22-10 7-11 22ZM36 64l22-13h40L83 64Z')+
    papel(petroleo,'M96 50q1-15 8-22 23 6 30 22Zm3 1h47l23 13H80Z')+
    borde(oro,1.45,'M104 14v9m-5 0h10M74 49q6-16 28-21-11 10-12 21m15-21q10 7 12 22M34 65l24-15h88')+
    borde(tinta,1.7,serie(9,i=>'M'+(60+10*i)+' 52l'+(-16+4*i)+' 11'))+
    papel(adobe,'M33 66h140v34H33Z')+
    papel(oro,'M34 70h138v4H34Zm44-3q26-37 52 0v33H78Z')+
    papel(tinta,serie(4,i=>'M'+(37+[0,21,96,116][i])+' 100V83q8-17 16 0v17Z')+'M82 100V67q22-30 44 0v33Z')+
    papel(verde,'M86 72q17-32 36 0Z')+
    borde(crema,1.5,'M76 67q28-41 56 0M34 67h44m51 0h43M87 73h35M83 78h42M104 57v16m-11-9 11 9 10-9')+
    borde(adobe,2,'M88 81v19m11-19v19m10-19v19m11-19v19')+
    borde(oro,1.4,'M41 83v10m21-10v10m75-10v10m20-10v10')+
    farol(23,49);
}
function barracas(){
  // Naves en dientes de sierra, tanque alto y chimenea fajada.
  return papel(tinta,'M33 81l5-61h-2v-5h17v5h-2l5 61Z')+
    papel(cobre,'M36 80l3-60h11l2 60Z')+
    papel(adobe,'M37 80l2-60h6l-2 60Z')+
    borde(crema,2,'M37 17h15M39 24h10M38 33h13M38 43h13')+
    borde(tinta,2,'M143 59l-1 32 23-32 2 31-24-31m-2 19h26')+
    papel(tinta,'M137 59V41h-3l20-12 21 12h-3v18Z')+
    papel(verde,'M138 40l16-9-5 9Z')+
    papel(sombra,'M139 44h31v13h-31Z')+
    papel(adobe,'M139 44h15v13h-15Z')+
    borde(oro,1.3,'M140 45h3v10m5-10v10m8-10v10')+
    papel(tinta,'M22 100V68l39-22v18l37-22v22l37-20v24l39 9v23Z')+
    papel(cobre,'M24 100V70l35-19v17l37-21v20l37-19v21l38 10v21Z')+
    papel(oro,'M28 69l28-15v15Zm35 0 29-17v17Zm37 0 29-16v16Z')+
    borde(sombra,2,'M46 60v9m30-7v8m8-14v14m32-10v10m7-14v14')+
    borde(oro,2,'M24 73h109m-109 3h93')+
    vanos(29,83,7,15,10,17)+vanos(140,85,2,14,10,15)+
    borde(adobe,1.3,'M25 91h13m7 0h9m7 0h9m5 0h9m6 0h10m10 0h10m21-6 14 3m7 3h5');
}

function laBoca(){
  // Transbordador calado y chapas de colores.
  const soporte=x=>en(x,0,
    borde(tinta,3.3,'M-16 100l10-77H6l11 77M-3 100V27h6v73')+
    borde(petroleo,1.9,'M-11 69 7 36H-7l19 33Zm-1 0 23 22m-22-22 23 22m0-21-23 20')+
    borde(oro,1.05,'M-16 99l10-76M-11 69H9'));
  return soporte(57)+soporte(148)+
    borde(tinta,3,'M30 35l25-13h95l26 13ZM55 23l-4-7h12l-4 7m84 0-3-7h13l-4 7M63 35l19 8h42l19-8')+
    borde(petroleo,1.85,serie(6,i=>'M'+(55+15*i)+' 34l7.5-11 7.5 11')+
      'M38 34h132M83 43l6-7 8 7 7-7 8 7 6-7 6 7M93 44v29m22-29v29')+
    borde(oro,1.3,'M31 34l24-13h94m-92 6v4m92-4v4')+
    papel(tinta,'M88 79V68h31v11Zm-68 21V61l15-10 18 9v17h15V67l13-12 21 11v12h33V62l21-11 23 8v41Z')+
    papel('#c85639','M22 100V62l13-8 14 8v38ZM103 100V80h31v20Z')+
    papel('#e6a638','M51 100V78h21v22Zm18-23v-9l12-10 18 10v10Zm69-5V63l18-9 19 7v11Z')+
    papel('#367577','M71 100V80h29v20Zm66 0V72h39v28Z')+
    borde(sombra,1.15,serie(8,i=>'M'+(24+3*i)+' 64v36')+serie(11,i=>'M'+(141+3*i)+' 74v25'))+
    vanos(27,69,2,11,7,11)+vanos(140,80,3,12,8,14)+
    papel(tinta,'M57 99V84h9v15Zm18 1V84h8v16Zm13 0V84h8v16Zm22 0V86h17v14Z')+
    borde(crema,1.6,'M22 62l13-9 15 9m18 6 13-11 18 11m38-6 19-9 20 8M23 81h26m22-3h29m36-5h41');
}

function abasto(){
  // Tres grandes bóvedas y dos alas bajas. Carpintería radial.
  const arco=(x,y,w)=>{
    const r=w/2,h=100-y;
    return en(x,y,papel(sombra,'M0 '+h+'V0a'+r+' '+r+' 0 0 1 '+w+' 0v'+h+'Z')+
      papel(adobe,'M0 '+h+'V0a'+r+' '+r+' 0 0 1 '+w+' 0l-4 1v'+(h-1)+'Z')+
      papel(tinta,'M5 '+h+'V0a'+(r-5)+' '+(r-5)+' 0 0 1 '+(w-10)+' 0v'+h+'Z')+
      papel(verde,'M6 0a'+(r-6)+' '+(r-6)+' 0 0 1 '+(w-12)+' 0Z')+
      borde(oro,1.25,'M7 -1h'+(w-14)+'M'+r+' '+(6-r)+'V0l'+((r-6)*.68)+' '+((6-r)*.68)+'M'+r+' 0l'+((6-r)*.68)+' '+((6-r)*.68))+
      borde(crema,1.6,'M1 '+(h-1)+'V0a'+(r-1)+' '+(r-1)+' 0 0 1 '+(w-2)+' 0'));
  };
  return papel(sombra,'M19 100V61l22-14 12-12h32l17-14h29l27 18 21 18v43Z')+
    arco(20,65,28)+arco(46,49,34)+arco(78,41,42)+arco(118,49,34)+arco(150,65,28)+
    borde(adobe,1.55,serie(4,i=>'M'+(86+8*i)+' 43v25')+serie(3,i=>'M'+(55+8*i)+' 51v17M'+(127+8*i)+' 51v17'))+
    papel(adobe,'M20 68h158v32H20Z')+
    borde(crema,2,'M21 69h155M23 73h153')+
    vanos(25,81,10,15,11,19)+
    papel(oro,'M75 100V72h48v28Z')+
    papel(tinta,'M81 100V78h36v22Z')+
    borde(adobe,2.2,'M93 80v20m12-20v20')+
    borde(sombra,2.5,'M75 73h49M30 90h42m52 0h48');
}
function once(){
  // Frente de la estación, mansardas y pabellón del reloj.
  return papel(tinta,'M21 100V66l9-19h125l20 16v37Z')+
    papel(petroleo,'M25 64l6-15h123l18 15Z')+
    borde(verde,1.7,serie(10,i=>'M'+(50+10*i)+' 50l-2 12'))+
    papel(adobe,'M23 66h149v34H23Z')+
    borde(crema,2,'M23 67h149M24 79h147')+
    vanos(28,72,12,12,7,5)+vanos(28,85,12,12,8,15)+
    serie(2,i=>en(24+120*i,0,papel(tinta,'M0 100V55l3-18 8-4 9 4 5 18v45Z')+
      papel(verde,'M2 54l3-16 6-3v19Z')+papel(oro,'M1 100V56h19v44Z')+
      papel(sombra,'M20 57h4v43h-4Z')+
      vanos(5,64,2,7,5,12)+vanos(6,84,1,12,10,16)+
      borde(crema,1.7,'M0 56h24M1 79h22M11 30v6')))+
    papel(tinta,'M65 100V57l6-8V39l8-10h7l7-10h7l9 10h6l9 10v10l6 8v43Z')+
    papel(verde,'M73 39l7-8h9l7-10 8 10h10l7 8Z')+
    papel(oro,'M67 100V58h5V41h48v17h5v42Z')+
    papel(cobre,'M74 58V44h44v14l-21-8Z')+
    papel(tinta,'M76 100V80a20 20 0 1 1 40 0v20Z')+
    papel(verde,'M79 80a17 17 0 1 1 34 0Z')+
    borde(adobe,1.8,'M84 68v32m8-37v37m8-37v37m8-32v32')+
    borde(crema,1.8,'M71 42h50M67 60l30-8 29 8M70 64v36M72 82h48m-24-63v-6')+
    reloj(96,47,9);
}

function mataderos(){
  // Recova y torre de la feria.
  return papel(sombra,'M21 100V69l14-14h121l21 14v31Z')+
    papel(cobre,'M23 67l12-12h124l16 12Z')+
    borde(oro,1.3,serie(17,i=>'M'+(34+i*7)+' 56l-6 11'))+
    papel(adobe,'M23 68h150v32H23Z')+
    borde(crema,2.5,'M22 68h151M23 73h150')+
    papel(tinta,serie(8,i=>'M'+(27+i*18)+' 100V87a7 9 0 0 1 14 0v13Z'))+
    borde(oro,1.45,serie(8,i=>'M'+(25+i*18)+' 98V87a9 11 0 0 1 16-6'))+
    papel(sombra,'M77 100V50h6V27l11-9 21 9v23h6v50Z')+
    papel(cobre,'M76 100V52h5V28h26v24h5v48Z')+
    papel(oro,'M80 100V55h5V30h17v25h5v45Z')+
    papel(adobe,'M85 52h17v22H85Z')+
    papel(cobre,'M79 28l15-11 19 11Z')+
    borde(tinta,1.3,'M94 9v10')+
    papel('#699491','M94 9l14 3-14 4Z')+
    vanos(86,37,2,8,6,9)+reloj(94,61,8)+
    papel(tinta,'M84 100V87a10 11 0 0 1 20 0v13Z')+
    borde(crema,1.8,'M79 28l15-11m-15 12h30M81 48h28M75 52h38M76 73h35M78 78v21M83 100V87a11 12 0 0 1 19-8')+
    farol(164,49);
}

const hitos=[boedo,almagro,sanTelmo,barracas,laBoca,abasto,once,mataderos].map(dibujar=>dibujar());
export function hito(i){
  const perfil=hitos[i];
  if(!perfil)return '';
  const id='recorte-cuadra-'+i;
  // La témpera sólo aparece en la silueta, sin tapar el cielo de los vanos.
  return '<g id="'+id+'">'+perfil+'</g>'+
    '<defs><mask id="'+id+'-borde" style="mask-type:alpha"><use href="#'+id+'"/></mask></defs>'+
    '<image class="tempera" mask="url(#'+id+'-borde)" href="g3d/modelo/frente/revoque.webp" '+
      'x="-6" y="-'+(i%3*45)+'" width="385" height="1056"/>';
}
