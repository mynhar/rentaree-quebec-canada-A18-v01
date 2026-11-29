/**
 * maplibre-gl.css (70 kB) no va en el CSS global: angular.json lo emite como
 * paquete aparte sin inyectar ("inject": false) y cada mapa lo pide con esta
 * función antes de crearse, así que la landing y las pantallas sin mapa no lo
 * descargan. Se inserta una sola vez, aunque haya varios mapas.
 */
let hoja: Promise<void> | undefined;

export function cargarHojaMaplibre(): Promise<void> {
  return (hoja ??= new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('maplibre.css', document.baseURI).href;
    link.onload = () => resolve();
    // Sin la hoja el mapa se pinta igual, peor vestido: no se bloquea, y el
    // próximo mapa lo vuelve a intentar.
    link.onerror = () => {
      link.remove();
      hoja = undefined;
      resolve();
    };
    // Delante de las demás hojas, como cuando era global: las reglas de los
    // componentes de mapa (sin encapsulación) ganan a las de MapLibre a igual
    // especificidad.
    document.head.insertBefore(link, document.head.querySelector('link[rel="stylesheet"], style'));
  }));
}
