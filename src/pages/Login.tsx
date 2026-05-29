import { useState } from 'react';
import { motion } from 'motion/react';
import { LogIn, Sparkles, MapPin, Globe, ArrowRight } from 'lucide-react';
import { auth } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleGoogleSignIn = async () => {
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      navigate('/profile');
    } catch (error) {
      console.error("Login Error:", error);
      alert("Failed to sign in. Please try again.");
    } finally {
      setLoading(false);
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
             className="w-16 h-1 w-24 bg-white rounded-full"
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
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="Google" />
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
                <span className="bg-pearl-white dark:bg-neutral-900 px-4 font-bold">Secure Auth</span>
              </div>
            </div>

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
            By continuing, you agree to our <span className="text-tunisian-red cursor-pointer">Terms of Service</span>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
