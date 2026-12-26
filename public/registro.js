// Registro de erros que antes sumiam em "catch {}". Cada lugar avisa uma vez só por abertura, para não encher o console.
//   regAviso: falha tolerável (armazenamento bloqueado, rede caiu): só no console do navegador.
//   regFalha: erro do próprio jogo: console e também o registro do servidor (/api/err, sem nome nem sala), sem mostrar nada na tela.
// Continuam em silêncio, de propósito, os casos esperados: fechar conexão já fechada, vibrar, tela cheia, captura do ponteiro.
const vistos = new Set();
const novo = (k) => !vistos.has(k) && !!vistos.add(k);
const texto = (e) => (e && e.message) || String(e);
export function regAviso(onde, e) {
  if (novo('a:' + onde)) console.warn('[' + onde + ']', texto(e));
}
export function regFalha(onde, e) {
  if (!novo('f:' + onde + ':' + texto(e))) return;
  console.error('[' + onde + ']', e);
  const rep = globalThis.__rep;
  if (rep) rep('INTERNO ' + onde + ': ' + texto(e));
}
