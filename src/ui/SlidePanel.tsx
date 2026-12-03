/// <reference lib="esnext" />
import * as React from 'react';
import { t } from '../app/i18n';

// A panel that slides down under the toolbar and back up (pattern slide-down-panels, canonical version: the gap is
// padding inside the row, a closed panel is inert, Escape closes and gives the focus back to its toolbar button)
export function SlidePanel({ id, open, title, onClose, children }: { id: string; open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const close = () => { onClose(); document.querySelector<HTMLElement>(`[aria-controls="${id}"]`)?.focus(); };
  return (
    <div id={id} className={`slide-wrap shrink-0 ${open ? 'open' : ''}`} inert={!open}>
      <div className="slide-inner">
        <div className="px-1 pb-6 pt-1">
          <section aria-label={title} className="max-h-[58dvh] overflow-auto sm:max-h-[70dvh] overscroll-contain rounded-3xl border border-line bg-card shadow-float"
            onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) close(); }}>
            <div className="panel-head">
              <h2 className="text-base font-bold">{title}</h2>
              <button type="button" className="tb" title={t('Close')} aria-label={t('Close')} onClick={close}>✕</button>
            </div>
            <div className="p-4 sm:p-5">{children}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
