// «Descargar como app» (cabecera y pie): instala el sitio como PWA.
// - Chrome/Edge/Android: se guarda el evento `beforeinstallprompt` y el botón abre el diálogo nativo.
// - iPhone/iPad (Safari no permite instalar desde JS): el botón abre un modal con los pasos
//   «Compartir → Añadir a pantalla de inicio».
// - Otros navegadores sin diálogo nativo: modal con indicaciones genéricas.
// Si el sitio ya se abre como app (display-mode standalone), los botones se ocultan.
import { html } from '../core/dom.js';
import { openModal } from './modal.js';

let deferred = null;
let started = false;

/** ¿Se está ejecutando ya como app instalada? */
export function isStandalone(win = globalThis) {
  try {
    return !!(win.matchMedia?.('(display-mode: standalone)').matches || win.navigator?.standalone === true);
  } catch { return false; }
}

/** iPhone, iPod o iPad (los iPad recientes se presentan como «MacIntel» con pantalla táctil). */
export function isIos(nav = globalThis.navigator) {
  const ua = String(nav?.userAgent ?? '');
  return /iPad|iPhone|iPod/.test(ua) || (nav?.platform === 'MacIntel' && (nav?.maxTouchPoints ?? 0) > 1);
}

function hideAll() {
  document.querySelectorAll('[data-install]').forEach((b) => { b.hidden = true; });
}

/** Llamar una vez al arrancar: registra el service worker y escucha el aviso de instalación. */
export function initInstall() {
  if (started) return;
  started = true;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('[install] SW no registrado:', err));
  }
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault(); // sin mini-barra automática: se instala desde nuestros botones
    deferred = ev;
  });
  window.addEventListener('appinstalled', () => { deferred = null; hideAll(); });
  if (isStandalone()) hideAll();
}

const SHARE_IOS = html`<svg class="install-steps__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12M8 7l4-4 4 4"></path><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"></path></svg>`;
const ADD_IOS = html`<svg class="install-steps__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="16" rx="4"></rect><path d="M12 8.5v7M8.5 12h7"></path></svg>`;

function showInstructions(t) {
  const ios = isIos();
  const steps = ios
    ? [
      html`${t('install_ios_step1', 'Abre esta página en Safari.')}`,
      html`${t('install_ios_step2', 'Toca el botón Compartir')} ${SHARE_IOS} ${t('install_ios_step2b', '(abajo o arriba de la pantalla).')}`,
      html`${t('install_ios_step3', 'Elige «Añadir a pantalla de inicio»')} ${ADD_IOS}`,
      html`${t('install_ios_step4', 'Pulsa «Añadir»: el torneo aparecerá como una app en tu pantalla de inicio.')}`,
    ]
    : [
      html`${t('install_other_step1', 'Abre el menú del navegador (⋮ o ⋯).')}`,
      html`${t('install_other_step2', 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio».')}`,
      html`${t('install_other_step3', 'En el ordenador también puedes usar el icono de instalar de la barra de direcciones.')}`,
    ];
  openModal(html`<h2 class="install-steps__title">${ios ? t('install_ios_title', 'Añadir a la pantalla de inicio') : t('install_app', 'Descargar app')}</h2>
    <ol class="install-steps">${steps.map((s) => html`<li>${s}</li>`)}</ol>`);
}

/**
 * Cablea los botones [data-install] dentro de `root` (el pie se repinta: llamar tras cada repintado;
 * un botón ya cableado no se vuelve a cablear).
 */
export function bindInstall(root, { t }) {
  root?.querySelectorAll('[data-install]').forEach((button) => {
    if (isStandalone()) { button.hidden = true; return; }
    if (button.dataset.installBound === '1') return;
    button.dataset.installBound = '1';
    button.addEventListener('click', async () => {
      if (deferred) {
        const ev = deferred;
        deferred = null; // el evento solo admite un prompt()
        try {
          await ev.prompt();
          const { outcome } = await ev.userChoice;
          if (outcome === 'accepted') hideAll();
        } catch { showInstructions(t); }
        return;
      }
      showInstructions(t);
    });
  });
}
