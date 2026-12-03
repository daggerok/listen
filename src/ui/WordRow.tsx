/// <reference lib="esnext" />
import { t } from '../app/i18n';

// One row "left -> right" of the 📖 Words panel with ✏️ and 🗑️, used by the own terms and the fix list
export function WordRow({ left, right, note, onEdit, onDelete }: { left: string; right: string; note?: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <li className="flex items-center gap-2 border-b border-line py-2 last:border-0" data-word-row>
      <div className="min-w-0 flex-1">
        <p className="truncate"><span className="font-semibold">{left}</span> <span className="text-dim">-&gt;</span> {right}</p>
        {note && <p className="truncate text-xs text-dim">{note}</p>}
      </div>
      <button type="button" className="btn sm w-11 shrink-0 !px-0" title={t('Change')} aria-label={t('Change')} onClick={(e) => { e.currentTarget.blur(); onEdit(); }}>✏️</button>
      <button type="button" className="btn sm w-11 shrink-0 !px-0" title={t('Delete')} aria-label={t('Delete')} onClick={(e) => { e.currentTarget.blur(); onDelete(); }}>🗑️</button>
    </li>
  );
}
