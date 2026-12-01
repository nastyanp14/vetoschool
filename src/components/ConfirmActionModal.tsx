import { useId, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import './ConfirmActionModal.css';

interface ConfirmActionModalProps {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  tone?: 'danger' | 'warning';
}

export default function ConfirmActionModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  tone = 'danger',
}: ConfirmActionModalProps) {
  const titleId = useId();
  const messageId = useId();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="app-modal-backdrop fixed inset-0 z-[90] flex items-center justify-center p-4"
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        initial={{ scale: 0.85, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.85 }}
        className="app-modal-surface admin-delete-modal glass rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center"
      >
        <h3 id={titleId} className="font-display font-black text-2xl text-purple-700 mb-2">{title}</h3>
        <p id={messageId} className="font-body font-normal text-purple-500 text-sm mb-6">{message}</p>
        <div className="admin-delete-modal__actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="admin-delete-modal__cancel"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`admin-delete-modal__confirm ${tone === 'warning' ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-lg hover:scale-105 disabled:hover:scale-100' : 'app-delete-confirm'}`}
          >
            {busy ? '...' : confirmLabel}
          </button>
        </div>
      </motion.section>
    </motion.div>
  );
}
