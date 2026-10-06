import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X, Compass, Map, MessageSquare, Twitter, Instagram, Facebook } from 'lucide-react';
import { ToastProvider } from './components/Toast';

// Pages
import Home from './pages/Home';
import Planner from './pages/Planner';
import Guide from './pages/Guide';
import Community from './pages/Community';
import PostDetails from './pages/PostDetails';
import CityDetail from './pages/CityDetail';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Legal from './pages/Legal';
import { useAuth, fetchProfile, Profile as ProfileRow } from './lib/supabase';

// TODO: replace with your real social profiles
const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/',
  twitter: 'https://twitter.com/',
  facebook: 'https://www.facebook.com/',
};

function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();
  const [profileData, setProfileData] = useState<ProfileRow | null>(null);
  const location = useLocation();

  useEffect(() => {
    if (!user) {
      setProfileData(null);
      return;
    }
    let cancelled = false;
    fetchProfile(user.id).then((p) => {
      if (!cancelled) setProfileData(p);
    });
    return () => { cancelled = true; };
  }, [user, location.pathname]);

  const navLinks = [
    { name: 'Guide', path: '/guide', icon: Compass },
    { name: 'AI Planner', path: '/planner', icon: Map },
    { name: 'Community', path: '/community', icon: MessageSquare },
  ];

  const avatarUrl = profileData?.avatar_url
    || `https://ui-avatars.com/api/?name=${encodeURIComponent(profileData?.full_name || 'Nomad')}&background=EB2D3B&color=fff`;

  return (
    <nav className="fixed top-0 left-0 w-full z-50 px-4 py-4 pointer-events-none">
      <div className="max-w-7xl mx-auto flex justify-between items-center bg-white/80 dark:bg-neutral-800/80 backdrop-blur-md rounded-full px-6 py-3 border border-white/20 dark:border-white/5 shadow-lg pointer-events-auto">
        <Link to="/" className="flex items-center gap-2 group">
          <span className="text-2xl font-sans font-extrabold text-tunisian-red tracking-tight transition-transform group-hover:scale-105">
            Aaslema
          </span>
         <span className="hidden sm:inline text-xs text-deep-ink/50 dark:text-pearl-white/50 uppercase tracking-widest font-medium mt-1">Tunisia</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              className={`flex items-center gap-2 text-sm font-medium transition-colors hover:text-tunisian-red ${
                location.pathname === link.path ? 'text-tunisian-red' : 'text-deep-ink/70 dark:text-pearl-white/70'
              }`}
            >
              <link.icon size={16} />
              {link.name}
            </Link>
          ))}
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/profile" className="flex items-center gap-2 group p-1 pr-4 bg-pearl-white dark:bg-neutral-700 rounded-full border border-deep-ink/5 hover:border-tunisian-red transition-all">
                <img src={avatarUrl} className="w-8 h-8 rounded-full border-2 border-white shadow-sm object-cover" alt="U" />
                <span className="text-[10px] font-bold uppercase tracking-widest dark:text-pearl-white">Profile</span>
              </Link>
            ) : (
              <Link to="/login" className="btn-primary">
                Join Us
              </Link>
            )}
          </div>
        </div>

        {/* Mobile Toggle */}
        <button
          className="md:hidden text-deep-ink dark:text-pearl-white"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden mt-2 bg-white dark:bg-neutral-800 rounded-3xl p-6 shadow-xl border border-white/20 dark:border-white/5 pointer-events-auto"
          >
            <div className="flex flex-col gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  to={link.path}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-4 text-lg font-medium p-2 rounded-xl hover:bg-pearl-white dark:hover:bg-neutral-700 transition-colors text-deep-ink dark:text-pearl-white"
                >
                  <link.icon size={20} className="text-tunisian-red" />
                  {link.name}
                </Link>
              ))}
              <Link
                to="/planner"
                onClick={() => setIsOpen(false)}
                className="btn-primary flex justify-center items-center gap-2"
              >
                Start Adventure
              </Link>
              {user && (
                <Link
                  to="/profile"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-4 text-lg font-medium p-2 rounded-xl hover:bg-pearl-white dark:hover:bg-neutral-700 transition-colors text-deep-ink dark:text-pearl-white"
                >
                   <div className="w-10 h-10 rounded-full border-2 border-tunisian-red/20 p-0.5">
                     <img src={avatarUrl} className="w-full h-full rounded-full object-cover" alt="U" />
                   </div>
                   Profile
                </Link>
              )}
              {!user && (
                <Link
                  to="/login"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-widest text-tunisian-red p-2"
                >
                  Join Us
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="bg-deep-ink text-pearl-white py-12 px-4 text-center">
      <div className="max-w-4xl mx-auto flex flex-col items-center gap-8">
        <div>
          <h2 className="text-3xl font-sans font-bold text-tunisian-red mb-2">Aaslema</h2>
          <p className="text-pearl-white/50 text-sm max-w-sm mx-auto leading-relaxed">
            The dedicated guide for nomads in Tunisia.
            Desert, sea, and history.
          </p>
        </div>

        <div className="flex gap-6 justify-center">
          <Link to="/guide" className="text-xs uppercase tracking-widest hover:text-tunisian-red transition-colors">Destinations</Link>
          <Link to="/planner" className="text-xs uppercase tracking-widest hover:text-tunisian-red transition-colors">AI Planner</Link>
          <Link to="/community" className="text-xs uppercase tracking-widest hover:text-tunisian-red transition-colors">Community</Link>
        </div>

        <div className="flex gap-6 justify-center text-pearl-white/40">
          <a href={SOCIAL_LINKS.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
            <Instagram size={18} className="hover:text-tunisian-red cursor-pointer transition-colors" />
          </a>
          <a href={SOCIAL_LINKS.twitter} target="_blank" rel="noreferrer" aria-label="Twitter">
            <Twitter size={18} className="hover:text-tunisian-red cursor-pointer transition-colors" />
          </a>
          <a href={SOCIAL_LINKS.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">
            <Facebook size={18} className="hover:text-tunisian-red cursor-pointer transition-colors" />
          </a>
        </div>

        <div className="w-full pt-8 border-t border-white/5 text-[10px] text-pearl-white/20 flex flex-col sm:flex-row justify-center gap-4">
          <p>© 2026 Aaslema Tunisia. Bikepackers & Backpackers.</p>
          <div className="flex gap-4 justify-center">
            <Link to="/legal" className="hover:text-tunisian-red transition-colors">Legal Mentions</Link>
            <Link to="/legal#privacy" className="hover:text-tunisian-red transition-colors">Privacy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <Router>
        <ScrollToTop />
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <main className="flex-grow pt-24">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/planner" element={<Planner />} />
              <Route path="/guide" element={<Guide />} />
              <Route path="/guide/:id" element={<CityDetail />} />
              <Route path="/community" element={<Community />} />
              <Route path="/community/post/:postId" element={<PostDetails />} />
              <Route path="/login" element={<Login />} />
              <Route path="/profile/:userId?" element={<Profile />} />
              <Route path="/legal" element={<Legal />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </Router>
    </ToastProvider>
  );
}
