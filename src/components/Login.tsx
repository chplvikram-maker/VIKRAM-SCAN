import { useState, type FormEvent } from 'react';
import { User, ArrowRight, PackageSearch } from 'lucide-react';
import { motion } from 'motion/react';

interface LoginProps {
  onLogin: (username: string) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      onLogin(username.trim());
    }
  };

  return (
    <div className="min-h-screen bg-natural-bg flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decorative Rings */}
      <div className="absolute top-[-20%] right-[-20%] w-[60%] h-[60%] bg-natural-accent/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[-20%] w-[60%] h-[60%] bg-natural-accent/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 120 }}
        className="w-full max-w-sm space-y-10 relative z-10"
      >
        <div className="space-y-5 text-center flex flex-col items-center">
          <div className="w-20 h-20 bg-natural-accent rounded-[2rem] flex items-center justify-center shadow-2xl shadow-natural-accent/25 hover:rotate-6 transition-transform duration-300">
            <PackageSearch className="w-10 h-10 text-white" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-5xl font-black text-natural-text tracking-tighter leading-none">
              VIKRAM <span className="text-natural-accent font-light">STOCK</span>
            </h1>
            <p className="text-natural-muted font-black uppercase tracking-[0.3em] text-[9px]">
              Inventory Control Terminal
            </p>
          </div>
        </div>

        <div className="bg-natural-screen border border-natural-border p-8 rounded-[2.5rem] shadow-xl space-y-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-natural-muted uppercase tracking-[0.25em] ml-2">
                Operator Identity
              </label>
              <div className="relative group">
                <User className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-natural-muted group-focus-within:text-natural-accent transition-colors duration-200" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="USERNAME / STAFF ID"
                  className="w-full pl-13 pr-5 py-4 bg-white rounded-2xl border-2 border-natural-border/60 focus:border-natural-accent outline-none transition-all duration-200 text-natural-text font-bold text-sm shadow-inner placeholder:text-zinc-300"
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-natural-accent hover:bg-natural-accent/90 text-white py-4.5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-natural-accent/10 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 flex items-center justify-center gap-2"
            >
              Start Session
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="flex items-center gap-4 px-4 opacity-50">
          <div className="flex-1 h-[1px] bg-natural-muted/20" />
          <div className="text-[8px] font-black text-natural-muted uppercase tracking-[0.3em] whitespace-nowrap">
            Warehouse Ops Control
          </div>
          <div className="flex-1 h-[1px] bg-natural-muted/20" />
        </div>
      </motion.div>
    </div>
  );
}
