import { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, MapPin, ArrowRight, Mail, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Link } from 'react-router-dom';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [magicSent, setMagicSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/profile` },
    });
    if (error) {
      console.error('Login Error:', error);
      setError('Google sign-in is not available right now. Try the email link below.');
      setLoading(false);
    }
    // On success the browser redirects to Google, so no need to reset loading.
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/profile` },
    });
    setLoading(false);
    if (error) {
      console.error('Magic link error:', error);
      setError(error.message);
    } else {
      setMagicSent(true);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 dark:bg-neutral-900 bg-pearl-white overflow-hidden">
      {/* Left Visual side */}
      <div className="hidden lg:relative lg:flex flex-col justify-end p-24 text-white overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1549488344-cbb6c34ce08b?q=80&w=2000"
            className="w-full h-full object-cover"
            alt="Tunisia landscape"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-tunisian-red/80 via-deep-ink/50" />
        </div>

        <div className="relative z-10 space-y-6">
           <motion.div
             initial={{ opacity: 0, x: -50 }}
             animate={{ opacity: 1, x: 0 }}
             className="h-1 w-24 bg-white rounded-full"
           />
           <h1 className="text-7xl font-bold font-serif italic leading-tight">
             Adventure is <br /><span className="text-white/60 not-italic font-normal">Calling.</span>
           </h1>
           <p className="text-xl font-light text-white/80 max-w-md">
             Join thousands of nomads sharing their tracks across the Tunisian territory.
           </p>
        </div>
      </div>

      {/* Right Login side */}
      <div className="flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full"
        >
          <div className="text-center mb-12">
            <span className="text-tunisian-red font-bold uppercase tracking-[0.4em] text-xs mb-4 block">Aaslema Tunisia</span>
            <h2 className="text-4xl font-bold dark:text-white mb-4">Welcome Nomad</h2>
            <p className="text-deep-ink/50 dark:text-pearl-white/40 font-light">
              Sign in to unlock AI Itineraries, Forum access, and personalized recommendations.
            </p>
          </div>

          <div className="space-y-6">
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-4 bg-white dark:bg-neutral-800 border-2 border-deep-ink/5 dark:border-white/5 p-5 rounded-3xl shadow-xl hover:shadow-2xl transition-all group disabled:opacity-50"
            >
              {loading ? (
                <div className="w-6 h-6 border-2 border-tunisian-red border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <img src="https://developers.google.com/identity/images/g-logo.png" className="w-6 h-6" alt="Google" />
                  <span className="font-bold dark:text-white uppercase tracking-widest text-xs">Continue with Google</span>
                  <ArrowRight size={18} className="text-tunisian-red group-hover:translate-x-2 transition-transform" />
                </>
              )}
            </button>

            <div className="relative py-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-deep-ink/10 dark:border-white/10" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-widest text-deep-ink/20">
                <span className="bg-pearl-white dark:bg-neutral-900 px-4 font-bold">Or use email</span>
              </div>
            </div>

            {magicSent ? (
              <div className="flex items-center gap-4 bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400 p-5 rounded-3xl">
                <CheckCircle2 size={24} className="shrink-0" />
                <p className="text-sm font-medium">
                  Magic link sent to <strong>{email}</strong>. Check your inbox to finish signing in.
                </p>
              </div>
            ) : (
              <form onSubmit={handleMagicLink} className="flex gap-3">
                <div className="relative flex-grow">
                  <Mail size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-deep-ink/20 dark:text-white/20" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-800 border-2 border-deep-ink/5 dark:border-white/5 rounded-3xl py-4 pl-14 pr-4 focus:outline-none focus:ring-2 focus:ring-tunisian-red/20 dark:text-white text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary px-6 shrink-0 disabled:opacity-50"
                >
                  Send Link
                </button>
              </form>
            )}

            {error && (
              <p className="text-xs text-tunisian-red text-center font-medium">{error}</p>
            )}

            <div className="grid grid-cols-2 gap-4">
               <div className="glass-card p-4 text-center">
                  <Sparkles size={20} className="text-tunisian-red mx-auto mb-2" />
                  <span className="text-[10px] font-bold uppercase tracking-tighter opacity-50">AI Planner</span>
               </div>
               <div className="glass-card p-4 text-center">
                  <MapPin size={20} className="text-tunisian-red mx-auto mb-2" />
                  <span className="text-[10px] font-bold uppercase tracking-tighter opacity-50">Live Guide</span>
               </div>
            </div>
          </div>

          <p className="text-center mt-12 text-[10px] text-deep-ink/30 dark:text-pearl-white/20 uppercase tracking-[0.2em]">
            By continuing, you agree to our <Link to="/legal" className="text-tunisian-red hover:underline">Terms of Service</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
