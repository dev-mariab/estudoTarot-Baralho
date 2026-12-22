import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) {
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
