// Abre un archivo del juego. Si viene comprimido con gzip lo descomprime el navegador, sin depender del servidor.
export async function abrir(respuesta) {
  if (!respuesta.ok) throw new Error('No está ' + respuesta.url);
  const datos = await respuesta.arrayBuffer(), [a, b] = new Uint8Array(datos, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return datos;
  return new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
