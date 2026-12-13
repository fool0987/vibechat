import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { LIMITS } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';

interface ReportModalProps {
  target: { userId: string | null; messageId: string | null; label: string } | null;
  onClose: () => void;
}

const PRESET_REASONS = [
  'Spam or unwanted messages',
  'Harassment or unkind behavior',
  'Inappropriate media',
  'Impersonation',
];

export const ReportModal: React.FC<ReportModalProps> = ({ target, onClose }) => {
  const { submitReport } = useVibe();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitReport({
        target_user_id: target.userId,
        message_id: target.messageId,
        reason,
      });
      setReason('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2 text-[var(--text-primary)]">
            <Flag className="w-4 h-4 text-rose-500" />
            <h3 className="text-base font-bold">Report {target.label}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {PRESET_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  reason === preset
                    ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, LIMITS.REPORT_MAX))}
            placeholder="Tell us what happened..."
            rows={3}
            required
            className="w-full rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--vibe-accent)]"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reason.trim().length < 3 || submitting}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
