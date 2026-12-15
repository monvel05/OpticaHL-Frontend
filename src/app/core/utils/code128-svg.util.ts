/**
 * Generador vectorial SVG de códigos de barras Code 128B (ISO/IEC 15417) sin dependencias externas.
 * Produce barras nítidas escaneables tanto en pantallas como en impresoras térmicas vía Ctrl + P.
 */

const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', // 0-9
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', // 10-19
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', // 20-29
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', // 30-39
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', // 40-49
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', // 50-59
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', // 60-69
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', // 70-79
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', // 80-89
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', // 90-99
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112'                                // 100-106
];

const START_CODE_B = 104;
const STOP_CODE = 106;

/**
 * Codifica una cadena ASCII imprimible en Code 128B y devuelve un `<svg>` escalable listo para impresión.
 *
 * @param valor - Código o SKU a codificar.
 * @returns Markup SVG con zonas silenciosas (quiet zones) a ambos lados.
 */
export function generarCode128SVG(valor: string): string {
  const texto = String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();

  if (!texto) return '';

  const codigos: number[] = [START_CODE_B];
  let checksum = START_CODE_B;

  for (let i = 0; i < texto.length; i++) {
    const code = texto.charCodeAt(i) - 32;
    if (code >= 0 && code <= 94) {
      codigos.push(code);
      checksum += code * (codigos.length - 1);
    }
  }

  codigos.push(checksum % 103);
  codigos.push(STOP_CODE);

  const quietModules = 10;
  let x = quietModules;
  const rects: string[] = [];

  for (const simbolo of codigos) {
    const patron = CODE128_PATTERNS[simbolo];
    for (let j = 0; j < patron.length; j++) {
      const ancho = Number(patron[j]);
      if (j % 2 === 0) {
        rects.push(`<rect x="${x}" y="0" width="${ancho}" height="40" fill="#000"/>`);
      }
      x += ancho;
    }
  }

  const totalWidth = x + quietModules;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} 40" preserveAspectRatio="none" shape-rendering="crispEdges" class="barcode-svg">${rects.join('')}</svg>`;
}
