import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) {
  document.addEventListener('click', async (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[data-oraculo-link]');
    if (!link) return;

    event.preventDefault();
    try {
      await Browser.open({ url: link.href });
    } catch (error) {
      console.error('Não foi possível abrir o Oráculo dos Deuses no navegador do app.', error);
      window.showToast?.('Não foi possível abrir o Oráculo dos Deuses.');
    }
  });

  App.addListener('backButton', async () => {
    const search = document.getElementById('search-overlay');
    const modal = document.getElementById('modal-overlay');

    if (!search.classList.contains('hidden')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      return;
    }

    if (!modal.classList.contains('hidden')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      return;
    }

    const activeTab = document.querySelector('.nav-item.active')?.dataset.tab;
    if (activeTab && activeTab !== 'inicio') {
      window.switchTab('inicio');
      return;
    }

    await App.exitApp();
  });
}
