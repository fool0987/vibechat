import React, { useRef, useState } from 'react';
import { ImagePlus, Sparkles, X } from 'lucide-react';
import { STORY_GRADIENTS } from '../lib/demoData';
import { LIMITS } from '../lib/validation';
import { useVibe } from '../hooks/useVibeStore';

interface CreateStoryModalProps {
  open: boolean;
  onClose: () => void;
}

export const CreateStoryModal: React.FC<CreateStoryModalProps> = ({ open, onClose }) => {
  const { createStory, showToast } = useVibe();
  const [textContent, setTextContent] = useState('');
  const [gradient, setGradient] = useState<string>(STORY_GRADIENTS[0]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Stories support photos only (no video uploads).', 'error');
      return;
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textContent.trim() && !imageFile) {
      showToast('Add a photo or a short note first.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await createStory({ textContent, imageFile, bgGradient: gradient });
      setTextContent('');
      setImageFile(null);
      setPreviewUrl(null);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to post story', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <h2 className="text-base font-bold text-[var(--text-primary)]">New 24h Story</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div
            className={`relative h-64 rounded-2xl overflow-hidden flex items-center justify-center p-6 text-center bg-gradient-to-br ${gradient}`}
          >
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Story preview"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="relative z-10 w-full">
              <textarea
                value={textContent}
                onChange={(e) => setTextContent(e.target.value.slice(0, LIMITS.STORY_TEXT_MAX))}
                placeholder="What's the move right now? ✨"
                rows={3}
                className="w-full resize-none rounded-2xl bg-black/35 backdrop-blur-md px-4 py-3 text-center text-base font-semibold text-white placeholder:text-white/70 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {STORY_GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradient(g)}
                  aria-label="Select background gradient"
                  className={`w-7 h-7 rounded-full bg-gradient-to-br ${g} cursor-pointer transition-transform ${
                    gradient === g ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:opacity-90 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              <span>{imageFile ? 'Swap photo' : 'Add photo'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[var(--text-muted)]">
              Auto-expires in 24 hours · Friends only
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--vibe-accent)' }}
            >
              <Sparkles className="w-4 h-4" />
              <span>{submitting ? 'Sharing...' : 'Share Story'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
