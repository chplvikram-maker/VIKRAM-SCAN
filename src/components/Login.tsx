import { useState, type FormEvent } from 'react';
import { User, ArrowRight, Package, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { TEXT as t } from '../lib/i18n';

interface LoginProps {
  onLogin: (username: string) => void;
  savedWorkers: string[];
  onRemoveWorker: (username: string) => void;
}

export default function Login({
  onLogin,
  savedWorkers,
  onRemoveWorker,
}: LoginProps) {
  const [username, setUsername] = useState('');
  const [editMode, setEditMode] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = username.trim();
    if (cleaned) {
      onLogin(cleaned);
    }
  };

  return (
    <div className="min-h-dvh bg-natural-screen flex flex-col justify-center px-5 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="w-full max-w-sm mx-auto space-y-7"
      >
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-natural-accent rounded-2xl flex items-center justify-center mx-auto shadow-sm">
            <Package className="w-8 h-8 text-white" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-natural-text tracking-tight">
              {t.brand}
            </h1>
            <p className="text-base font-bold text-natural-text">
              {t.loginTitle}
            </p>
            <p className="text-sm text-natural-muted">
              {t.loginSubtitle}
            </p>
          </div>
        </div>

        {/* Saved Workers One-Tap Selection */}
        {savedWorkers.length > 0 && (
          <section className="bg-white border border-natural-border rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-natural-muted">
                {t.savedWorkers}
              </h2>
              <button
                type="button"
                onClick={() => setEditMode((v) => !v)}
                className="min-h-[34px] px-3 rounded-lg text-xs font-bold text-natural-accent bg-natural-bg"
              >
                {editMode ? t.done : t.removeWorker}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {savedWorkers.map((worker) => (
                <div key={worker} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!editMode) onLogin(worker);
                    }}
                    className="flex-1 min-h-[54px] px-4 rounded-2xl bg-natural-screen border border-natural-border active:bg-natural-bg flex items-center justify-between gap-3 text-left"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-natural-accent/10 text-natural-accent flex items-center justify-center shrink-0">
                        <User className="w-5 h-5" />
                      </span>
                      <span className="text-base font-bold text-natural-text truncate">
                        {worker}
                      </span>
                    </span>
                    {!editMode && (
                      <ArrowRight className="w-5 h-5 text-natural-muted shrink-0" />
                    )}
                  </button>
                  {editMode && (
                    <button
                      type="button"
                      onClick={() => onRemoveWorker(worker)}
                      aria-label={`${t.removeWorker} ${worker}`}
                      className="min-w-[50px] min-h-[54px] rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* New Worker Name Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-natural-border rounded-3xl p-4 space-y-4"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="worker-name"
              className="block text-sm font-bold text-natural-text"
            >
              {t.newWorkerLabel}
            </label>
            <div className="relative">
              <User className="w-5 h-5 text-natural-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="worker-name"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t.newWorkerPlaceholder}
                autoComplete="name"
                className="w-full min-h-[54px] pl-11 pr-4 rounded-2xl bg-natural-screen border border-natural-border focus:border-natural-accent text-base font-semibold text-natural-text placeholder:font-normal placeholder:text-natural-muted/75 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!username.trim()}
            className="w-full min-h-[56px] rounded-2xl bg-natural-accent disabled:opacity-45 text-white text-base font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
          >
            <span>{t.startWork}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </motion.div>
    </div>
  );
}
