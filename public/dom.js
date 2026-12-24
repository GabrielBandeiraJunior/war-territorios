// atalho do querySelector, num módulo à parte para os módulos extraídos do client.js poderem usá-lo ao carregar
export const $ = (q) => document.querySelector(q);
export const cv = $('#c'); // canvas do mapa
// botão que só age depois de segurado por `ms` (mouse, dedo ou Enter/Espaço); soltar antes cancela e chama `curto`
export function holdPress(btn, fn, ms = 1000, curto) {
  let tm = 0,
    raf = 0;
  const solta = (e) => {
      if (tm && (e?.type === 'pointerup' || e?.type === 'keyup')) curto?.();
      clearTimeout(tm);
      tm = 0;
      cancelAnimationFrame(raf);
      btn.style.removeProperty('--hp');
      btn.classList.remove('hold');
    },
    segura = () => {
      if (tm || btn.disabled) return;
      btn.classList.add('hold');
      // barra de progresso feita no script: continua andando com animações desligadas (opção do jogo ou do sistema)
      const t0 = performance.now(),
        anda = () => {
          btn.style.setProperty('--hp', Math.min(100, ((performance.now() - t0) / ms) * 100) + '%');
          raf = requestAnimationFrame(anda);
        };
      anda();
      tm = setTimeout(() => {
        solta();
        fn();
      }, ms);
    };
  btn.addEventListener('pointerdown', (e) => e.button === 0 && segura());
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur', 'keyup']) btn.addEventListener(ev, solta);
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation(); // Espaço também é o atalho de recrutar
    segura();
  });
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // toque longo no celular
  return {segura, solta};
}
