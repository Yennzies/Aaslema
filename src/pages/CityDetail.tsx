import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { 
  Heart, 
  MapPin, 
  ArrowLeft, 
  Utensils, 
  History, 
  Sparkles, 
  Calendar,
  ThumbsUp,
  Share2,
  Navigation,
  Star,
  CheckCircle2,
  Loader2,
  Map as MapIcon,
  Camera,
  MessageSquare,
  Facebook,
  Twitter,
  X,
  Zap,
  Info
} from 'lucide-react';
import { cities } from '../data/cities';
import { useState, useEffect } from 'react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, getDoc, setDoc, updateDoc, increment, arrayUnion, arrayRemove, collection, query, where, getCountFromServer, onSnapshot, orderBy, addDoc, serverTimestamp } from 'firebase/firestore';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

function CityAITips({ cityName }: { cityName: string }) {
  const [tip, setTip] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTip() {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: `You are a nomad expert for Tunisia. Provide a one-paragraph "Insider Secret" or "Pro Tip" for a traveler visiting the governorate of ${cityName}. Keep it atmospheric, practical, and under 250 characters. Mention one specific dish or hidden spot.`,
        });
        setTip(response.text || null);
      } catch (err) {
        console.error("Gemini Error:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchTip();
  }, [cityName]);

  if (loading) return (
    <div className="bg-tunisian-red text-white p-8 rounded-[2rem] animate-pulse">
      <div className="h-4 w-1/3 bg-white/20 rounded-full mb-4" />
      <div className="h-2 w-full bg-white/10 rounded-full mb-2" />
      <div className="h-2 w-2/3 bg-white/10 rounded-full" />
    </div>
  );

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-tunisian-red text-white p-8 rounded-[2rem] shadow-xl relative overflow-hidden group"
    >
      <div className="absolute top-0 right-0 p-8 opacity-20 rotate-12 group-hover:rotate-0 transition-transform duration-700">
        <Zap size={80} />
      </div>
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="bg-white/20 p-2 rounded-lg">
            <Sparkles size={16} />
          </div>
          <span className="text-[10px] uppercase font-black tracking-widest text-white/80">Nomad Intelligence</span>
        </div>
        <p className="text-sm font-medium leading-relaxed italic">
          "{tip}"
        </p>
      </div>
    </motion.div>
  );
}

export default function CityDetail() {
  const { id } = useParams();
  const city = cities.find(c => c.id === id);
  const [likes, setLikes] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [isVisited, setIsVisited] = useState(false);
  const [isInPlan, setIsInPlan] = useState(false);
  const [loadingAction, setLoadingAction] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'highlights' | 'moments'>('overview');
  const [moments, setMoments] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [communityCount, setCommunityCount] = useState(0);
  const [newMoment, setNewMoment] = useState({
    url: '',
    location: '',
    description: ''
  });

  useEffect(() => {
    if (!city) return;
    
    // Fetch moments from Firestore
    const momentsQuery = query(
      collection(db, 'cities', city.id, 'moments'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(momentsQuery, (snapshot) => {
      const fetchedMoments = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setMoments(fetchedMoments);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `cities/${city.id}/moments`);
    });

    return () => unsubscribe();
  }, [city]);

  const handleUploadMoment = () => {
    setIsUploading(true);
  };

  const handleFinishUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!city || !newMoment.url || !auth.currentUser) return;

    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};

      const momentData = {
        userId: auth.currentUser.uid,
        userName: userData.fullName || auth.currentUser.displayName || auth.currentUser.email?.split('@')[0],
        userAvatarUrl: userData.avatarUrl || userData.photoUrl || auth.currentUser.photoURL || null,
        location: newMoment.location || 'Unknown Location',
        caption: (newMoment as any).description || '',
        url: newMoment.url,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'cities', city.id, 'moments'), momentData);
      
      // Reset
      setIsUploading(false);
      setNewMoment({ url: '', location: '', description: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `cities/${city.id}/moments`);
    }
  };

  const ACHIEVEMENTS = [
    { id: 'first_visit', title: 'First Contact', icon: '📍', desc: 'Arrived at the governorate.' },
    { id: 'local_eats', title: 'Flavour Hunter', icon: '🥘', desc: 'Tried a local delicacy.' },
    { id: 'hidden_path', title: 'Pathfinder', icon: '🧭', desc: 'Discovered a hidden gem.' }
  ];

  useEffect(() => {
    const fetchData = async () => {
      if (!city) return;

      const planned = JSON.parse(localStorage.getItem('planned_cities') || '[]');
      setIsInPlan(planned.includes(city.name));

      // 1. Fetch persistent city stats
      try {
        const cityRef = doc(db, 'cities', city.id);
        const citySnap = await getDoc(cityRef);
        if (citySnap.exists()) {
          setLikes(citySnap.data().likes || 0);
        } else {
          // Initialize if doesn't exist
          try {
            await setDoc(cityRef, { likes: 0, recommendations: 0 });
          } catch (e) {
             handleFirestoreError(e, OperationType.WRITE, `cities/${city.id}`);
          }
        }

        // 2. Fetch community posts count
        const postsQuery = query(collection(db, 'posts'), where('cityId', '==', city.id));
        const countSnap = await getCountFromServer(postsQuery);
        setCommunityCount(countSnap.data().count);

        // 3. Check user interactions
        if (auth.currentUser) {
          const userRef = doc(db, 'users', auth.currentUser.uid);
          try {
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              const userData = userSnap.data();
              setHasLiked(userData.likedCities?.includes(city.id) || false);
              setIsVisited(userData.visitedCities?.includes(city.id) || false);
            }
          } catch (e) {
            handleFirestoreError(e, OperationType.GET, `users/${auth.currentUser.uid}`);
          }
        }
      } catch (e) {
        console.error("Error fetching city data:", e);
      }
    };

    fetchData();
  }, [city, auth.currentUser]);

  if (!city) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 bg-pearl-white dark:bg-neutral-900 px-4">
        <div className="text-tunisian-red animate-pulse"><MapPin size={64} /></div>
        <h1 className="text-4xl font-bold dark:text-white text-center">City not found</h1>
        <p className="text-deep-ink/50 dark:text-pearl-white/40 text-center max-w-xs">We couldn't find the governorate you're looking for.</p>
        <Link to="/guide" className="btn-primary mt-6 px-10">Discover Other Cities</Link>
      </div>
    );
  }

  const handleAddToPlan = () => {
    if (!city) return;
    const planned = JSON.parse(localStorage.getItem('planned_cities') || '[]');
    let newPlanned;
    if (planned.includes(city.name)) {
      newPlanned = planned.filter((c: string) => c !== city.name);
      setIsInPlan(false);
    } else {
      newPlanned = [...planned, city.name];
      setIsInPlan(true);
    }
    localStorage.setItem('planned_cities', JSON.stringify(newPlanned));
  };

  const handleLike = async () => {
    if (!auth.currentUser) {
      alert("Please sign in to like cities!");
      return;
    }
    if (loadingAction) return;

    setLoadingAction(true);
    try {
      const cityRef = doc(db, 'cities', city.id);
      const userRef = doc(db, 'users', auth.currentUser.uid);

      if (!hasLiked) {
        try {
          await updateDoc(cityRef, { likes: increment(1) });
          await updateDoc(userRef, { likedCities: arrayUnion(city.id) });
        } catch (e) {
          handleFirestoreError(e, OperationType.UPDATE, `cities/${city.id}`);
        }
        setLikes(prev => prev + 1);
        setHasLiked(true);
      } else {
        try {
          await updateDoc(cityRef, { likes: increment(-1) });
          await updateDoc(userRef, { likedCities: arrayRemove(city.id) });
        } catch (e) {
          handleFirestoreError(e, OperationType.UPDATE, `cities/${city.id}`);
        }
        setLikes(prev => prev - 1);
        setHasLiked(false);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAction(false);
    }
  };

  const handleToggleVisited = async () => {
    if (!auth.currentUser) {
      alert("Please sign in to mark as visited!");
      return;
    }
    setLoadingAction(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      if (!isVisited) {
        try {
          await updateDoc(userRef, { visitedCities: arrayUnion(city.id) });
        } catch (e) {
          handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
        }
        setIsVisited(true);
      } else {
        try {
          await updateDoc(userRef, { visitedCities: arrayRemove(city.id) });
        } catch (e) {
          handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
        }
        setIsVisited(false);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAction(false);
    }
  };

  return (
    <div className="min-h-screen bg-pearl-white dark:bg-neutral-900 pb-24 overflow-x-hidden">
      {/* Immersive Header */}
      <section className="relative h-[85vh] overflow-hidden">
        <motion.img 
          initial={{ scale: 1.25 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.5, ease: "easeOut" }}
          src={city.image} 
          className="w-full h-full object-cover"
          alt={city.name}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/20 to-pearl-white dark:to-neutral-900" />
        
        <div className="absolute top-24 left-4 md:left-12 z-20">
          <Link to="/guide" className="flex items-center gap-3 text-white bg-black/20 hover:bg-tunisian-red backdrop-blur-2xl px-6 py-3 rounded-2xl transition-all border border-white/10 text-xs font-bold uppercase tracking-widest group">
            <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> Back to Guide
          </Link>
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pt-10 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 60 }}
            transition={{ delay: 0.5, duration: 1 }}
            className="h-1 bg-tunisian-red rounded-full mb-8"
          />
          <motion.h1 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 1 }}
            className="text-6xl md:text-[8rem] lg:text-[10rem] text-white font-black mb-2 drop-shadow-2xl leading-none italic uppercase tracking-tighter"
          >
            {city.name}
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="text-sahara-sand text-[10px] md:text-xs font-black uppercase tracking-[1em] mt-2 bg-black/20 backdrop-blur-md px-6 py-2 rounded-full border border-white/10"
          >
            {city.title}
          </motion.p>
        </div>

        {/* Action Bar - Re-engineered for high visibility and no overlap */}
        <div className="absolute bottom-8 left-0 right-0 z-40 flex flex-col items-center gap-6 px-4">
           {/* Quick Facts Bar */}
           <motion.div 
             initial={{ y: 20, opacity: 0 }}
             animate={{ y: 0, opacity: 1 }}
             transition={{ delay: 0.8 }}
             className="flex flex-wrap items-center justify-center gap-6 bg-black/40 backdrop-blur-xl p-4 rounded-3xl border border-white/10 text-white shadow-2xl"
           >
              <div className="flex items-center gap-2 px-3 border-r border-white/10 last:border-none">
                <Sparkles size={14} className="text-sahara-sand" />
                <div className="flex flex-col">
                  <span className="text-[8px] uppercase font-black tracking-tighter opacity-60">Vibe</span>
                  <span className="text-[10px] font-bold uppercase">{city.vibe}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 border-r border-white/10 last:border-none">
                <Calendar size={14} className="text-sahara-sand" />
                <div className="flex flex-col">
                  <span className="text-[8px] uppercase font-black tracking-tighter opacity-60">Best Visit</span>
                  <span className="text-[10px] font-bold uppercase">{city.bestTime}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3">
                <MapPin size={14} className="text-sahara-sand" />
                <div className="flex flex-col">
                  <span className="text-[8px] uppercase font-black tracking-tighter opacity-60">Registry</span>
                  <span className="text-[10px] font-bold uppercase">{city.population} Spirits</span>
                </div>
              </div>
           </motion.div>

           <motion.div 
             initial={{ y: 20, opacity: 0 }}
             animate={{ y: 0, opacity: 1 }}
             className="flex flex-wrap items-center justify-center gap-2 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl p-2 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/20"
           >
              <button 
                onClick={handleAddToPlan}
                className={`flex items-center gap-2 px-6 py-4 rounded-[1.8rem] font-bold transition-all ${isInPlan ? 'bg-sahara-sand text-deep-ink shadow-lg' : 'text-deep-ink/60 dark:text-white/60 hover:bg-black/5 dark:hover:bg-white/5'}`}
              >
                {isInPlan ? <CheckCircle2 size={16} /> : <Calendar size={16} />}
                <span className="text-[10px] font-black uppercase tracking-widest">{isInPlan ? 'Plan Stored' : 'Add to Plan'}</span>
              </button>
              
              <div className="h-6 w-px bg-black/5 dark:bg-white/10 hidden sm:block" />

              <button 
                onClick={handleToggleVisited}
                disabled={loadingAction}
                className={`flex items-center gap-2 px-6 py-4 rounded-[1.8rem] font-bold transition-all ${isVisited ? 'bg-green-600 text-white shadow-lg' : 'text-deep-ink/60 dark:text-white/60 hover:bg-black/5 dark:hover:bg-white/5'}`}
              >
                {isVisited ? <CheckCircle2 size={16} /> : <MapPin size={16} />}
                <span className="text-[10px] font-black uppercase tracking-widest">{isVisited ? 'Checked In' : 'Visit City'}</span>
              </button>

              <div className="h-6 w-px bg-black/5 dark:bg-white/10 hidden sm:block" />

              <button 
                onClick={handleLike}
                disabled={loadingAction}
                className={`flex items-center gap-2 px-6 py-4 rounded-[1.8rem] font-bold transition-all ${hasLiked ? 'bg-tunisian-red text-white shadow-lg' : 'text-deep-ink/60 dark:text-white/60 hover:bg-black/5 dark:hover:bg-white/5'}`}
              >
                <Heart size={16} fill={hasLiked ? 'white' : 'none'} className={hasLiked ? 'animate-pulse' : ''} />
                <span className="text-xs font-mono font-bold">{likes}</span>
              </button>

              <div className="h-6 w-px bg-black/5 dark:bg-white/10 hidden sm:block" />

              <button 
                onClick={() => setShowShareModal(true)}
                className="text-deep-ink/40 dark:text-white/40 p-4 rounded-full hover:bg-tunisian-red hover:text-white transition-all"
              >
                <Share2 size={16} />
              </button>
           </motion.div>
        </div>
      </section>

      {/* Community Post Count Floating Indicator */}
      <div className="max-w-7xl mx-auto px-4 mt-8">
        <Link 
          to="/community" 
          state={{ filter: city.id }}
          className="inline-flex items-center gap-3 bg-white dark:bg-neutral-800 p-4 rounded-2xl border border-black/5 dark:border-white/5 hover:border-tunisian-red transition-all group shadow-xl"
        >
          <div className="bg-tunisian-red/10 p-3 rounded-xl text-tunisian-red">
            <MessageSquare size={18} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-tunisian-red">{communityCount} Community Posts</p>
            <p className="text-[9px] text-deep-ink/40 dark:text-white/30 font-bold uppercase tracking-widest leading-none">Join the conversation in {city.name}</p>
          </div>
          <motion.div 
            animate={{ x: [0, 5, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="ml-4 text-tunisian-red opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Sparkles size={14} />
          </motion.div>
        </Link>
      </div>

      {/* Content Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-4 mt-12 mb-8 border-b dark:border-white/10 flex gap-12 overflow-x-auto no-scrollbar">
          {['overview', 'highlights', 'moments'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`pb-4 text-xs font-black uppercase tracking-[0.2em] transition-all relative flex-shrink-0 ${activeTab === tab ? 'text-tunisian-red' : 'text-deep-ink/40 dark:text-off-white/40'}`}
            >
              {tab}
              {activeTab === tab && <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-1 bg-tunisian-red rounded-full" />}
            </button>
          ))}
      </div>

      {/* Main Content Sections */}
      <div className="max-w-7xl mx-auto px-4 space-y-32">
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-16"
            >
              <div className="lg:col-span-2 space-y-24">
                {/* History Module */}
                <motion.div 
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-4 text-tunisian-red mb-4">
                     <History size={28} />
                     <span className="text-xs uppercase font-bold tracking-[0.4em]">Ancient Legacy</span>
                  </div>
                  <h2 className="text-5xl font-serif italic dark:text-white">Historical Context</h2>
                  <p className="text-2xl text-deep-ink/60 dark:text-pearl-white/60 font-light leading-relaxed">
                    {city.sections.history}
                  </p>
                </motion.div>

                {/* Visual Journey Gallery */}
                <div className="space-y-8">
                  <div className="flex items-center justify-between">
                    <h3 className="text-3xl font-serif italic dark:text-white">Visual Journey</h3>
                    <div className="flex gap-2">
                       <div className="w-2 h-2 rounded-full bg-tunisian-red" />
                       <div className="w-2 h-2 rounded-full bg-sahara-sand" />
                       <div className="w-2 h-2 rounded-full bg-deep-ink dark:bg-white" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                     {city.gallery.map((img, i) => (
                       <motion.div 
                         key={img}
                         initial={{ opacity: 0, scale: 0.9 }}
                         whileInView={{ opacity: 1, scale: 1 }}
                         viewport={{ once: true }}
                         transition={{ delay: i * 0.1 }}
                         className={`relative rounded-3xl overflow-hidden shadow-2xl ${i === 0 ? 'col-span-2 aspect-video' : 'aspect-square'}`}
                       >
                          <img src={img} className="w-full h-full object-cover hover:scale-105 transition-transform duration-700" alt="Governorate view" />
                       </motion.div>
                     ))}
                  </div>
                </div>

                {/* Gastronomy Module */}
                <div className="bg-deep-ink dark:bg-neutral-800 rounded-[3rem] p-12 text-white relative overflow-hidden">
                   <div className="absolute top-0 right-0 p-8 opacity-10">
                     <Utensils size={140} />
                   </div>
                   <div className="relative z-10 space-y-8">
                     <h3 className="text-4xl font-serif italic mb-6">Culinary Mission</h3>
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {city.sections.restaurants.map(rest => (
                          <div key={rest} className="p-6 bg-white/5 rounded-2xl border border-white/5 hover:bg-tunisian-red transition-all cursor-pointer">
                            <span className="font-bold text-sm block mb-1">{rest}</span>
                            <span className="text-[9px] uppercase tracking-widest opacity-40">Local Speciality</span>
                          </div>
                        ))}
                     </div>
                   </div>
                </div>
              </div>

              {/* Sidebar: Achievements and Facts */}
              <div className="space-y-12">
                 <div className="glass-card p-10 space-y-8 bg-sahara-sand/5 border-sahara-sand/20">
                    <h4 className="text-[10px] uppercase font-black tracking-widest text-sahara-sand flex items-center gap-2">
                       <Star size={12} /> Achievements
                    </h4>
                    <div className="space-y-4">
                       {ACHIEVEMENTS.map(badge => (
                         <div key={badge.id} className="flex gap-4 group">
                            <div className="w-12 h-12 bg-white dark:bg-neutral-800 rounded-2xl flex items-center justify-center text-xl shadow-lg group-hover:scale-110 transition-transform">
                               {badge.icon}
                            </div>
                            <div>
                               <h5 className="font-bold text-xs dark:text-white">{badge.title}</h5>
                               <p className="text-[9px] opacity-40 uppercase tracking-widest leading-tight">{badge.desc}</p>
                            </div>
                         </div>
                       ))}
                    </div>
                 </div>

                 <div className="glass-card p-10 space-y-6">
                    <div className="flex items-center gap-3 mb-4">
                       <Calendar className="text-tunisian-red" size={24} />
                       <h3 className="text-2xl font-serif italic dark:text-white">Cultural Pulse</h3>
                    </div>
                    {city.sections.events.map(event => (
                      <div key={event} className="p-5 bg-pearl-white dark:bg-neutral-800 rounded-2xl border border-deep-ink/5 flex items-center justify-between group cursor-pointer hover:border-tunisian-red/30 transition-all">
                         <span className="font-bold text-sm dark:text-white">{event}</span>
                         <Star className="text-sahara-sand opacity-0 group-hover:opacity-100 transition-opacity" size={14} fill="currentColor" />
                      </div>
                    ))}
                 </div>

                 <CityAITips cityName={city.name} />
              </div>
            </motion.div>
          )}

          {activeTab === 'highlights' && (
            <motion.div 
               key="highlights"
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               exit={{ opacity: 0, scale: 0.95 }}
               className="space-y-16"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {city.highlights.map((h, i) => (
                  <motion.div 
                    key={h}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="glass-card p-10 flex flex-col gap-6 group hover:translate-y--2 transition-all shadow-xl hover:shadow-2xl border-none"
                  >
                    <div className="flex justify-between items-start">
                       <div className="w-16 h-16 bg-tunisian-red/5 rounded-2xl flex items-center justify-center text-tunisian-red shadow-inner">
                          <Navigation size={28} />
                       </div>
                       <button 
                         onClick={() => {
                           setNewMoment({...newMoment, location: h});
                           setIsUploading(true);
                         }}
                         className="p-3 bg-sahara-sand/10 text-sahara-sand rounded-xl hover:bg-sahara-sand hover:text-deep-ink transition-all shadow-sm"
                       >
                         <Camera size={18} />
                       </button>
                    </div>
                    <div>
                      <h4 className="text-2xl font-serif italic mb-2 dark:text-white group-hover:text-tunisian-red transition-colors">{h}</h4>
                      <p className="text-xs text-deep-ink/40 dark:text-pearl-white/40 leading-relaxed">Considered a vital marker on the {city.name} trail. A must for any adventurous soul exploring the governorate.</p>
                      
                      {/* Show moments count for this location */}
                      {moments.filter(m => m.location === h).length > 0 && (
                        <div className="mt-4 flex items-center gap-2">
                           <div className="flex -space-x-2">
                              {moments.filter(m => m.location === h).slice(0, 3).map(m => (
                                <img key={m.id} src={m.url} className="w-6 h-6 rounded-full border-2 border-white dark:border-neutral-900 object-cover" alt="User moment" />
                              ))}
                           </div>
                           <span className="text-[9px] font-black uppercase text-tunisian-red">{moments.filter(m => m.location === h).length} Captured Moments</span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>

               {/* Hidden Gems Embedded in Highlights */}
               <div className="bg-sahara-sand rounded-[3rem] p-16 text-deep-ink">
                  <div className="flex flex-col lg:flex-row gap-12 items-center">
                    <div className="lg:w-1/3">
                       <span className="text-[10px] uppercase font-black tracking-widest text-deep-ink/60 mb-2 block">Premium Insights</span>
                       <h3 className="text-4xl font-serif italic leading-tight">Beyond the Map: <br/>Hidden Gems</h3>
                    </div>
                    <div className="lg:w-2/3 grid grid-cols-1 md:grid-cols-2 gap-8">
                       {city.sections.gems.map(gem => (
                         <div key={gem} className="flex gap-4">
                            <div className="bg-deep-ink/10 w-2 h-2 rounded-full mt-2" />
                            <div>
                               <h4 className="font-bold text-xl">{gem}</h4>
                               <p className="text-xs text-deep-ink/60 uppercase font-black tracking-widest">Secret Recommendation</p>
                            </div>
                         </div>
                       ))}
                    </div>
                  </div>
               </div>
            </motion.div>
          )}

          {activeTab === 'moments' && (
            <motion.div 
               key="moments"
               initial={{ opacity: 0, x: 20 }}
               animate={{ opacity: 1, x: 0 }}
               exit={{ opacity: 0, x: -20 }}
               className="space-y-12"
            >
              <div className="flex flex-col md:flex-row justify-between items-center gap-8 bg-white dark:bg-neutral-800 p-12 rounded-[4rem] border border-black/5">
                <div className="max-w-xl text-center md:text-left">
                  <h3 className="text-4xl font-serif italic mb-4 dark:text-white">The Nomad Trail Book</h3>
                  <p className="text-lg text-deep-ink/40 dark:text-pearl-white/40 font-light">Capture your achievements and moments along the way. Your personal gallery of the {city.name} trail.</p>
                </div>
                <button 
                  onClick={handleUploadMoment}
                  className="bg-tunisian-red text-white px-12 py-6 rounded-3xl font-bold uppercase tracking-[0.2em] shadow-2xl hover:scale-105 transition-all flex items-center gap-3"
                >
                  <Sparkles size={20} /> Add Moment
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {moments.map(moment => (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    key={moment.id} 
                    className="aspect-square rounded-[2.5rem] overflow-hidden border-8 border-white dark:border-neutral-800 shadow-2xl relative group"
                  >
                    <img src={moment.url} className="w-full h-full object-cover group-hover:scale-110 transition-all duration-700" alt="Moment" />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity p-8 flex flex-col justify-end">
                      {moment.location && (
                        <div className="flex items-center gap-2 text-sahara-sand mb-2">
                          <Navigation size={12} />
                          <span className="text-[10px] font-black uppercase tracking-widest">{moment.location}</span>
                        </div>
                      )}
                      <p className="text-white text-sm font-medium leading-relaxed mb-4">{moment.description}</p>
                      <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest">Captured {new Date(moment.date).toLocaleDateString()}</p>
                    </div>
                  </motion.div>
                ))}
                
                {moments.length === 0 && (
                  <div className="col-span-full py-32 text-center border-4 border-dashed border-deep-ink/5 dark:border-white/5 rounded-[4rem]">
                    <div className="bg-sahara-sand/10 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8">
                       <MapIcon size={48} className="text-sahara-sand opacity-20" />
                    </div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-deep-ink/20 dark:text-white/20">Your journey here is yet to be captured.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* Moment Upload Modal */}
      <AnimatePresence>
        {isUploading && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 1 }} 
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-black/80 backdrop-blur-2xl" 
               onClick={() => setIsUploading(false)} 
            />
            <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="bg-white dark:bg-neutral-800 w-full max-w-lg rounded-[3rem] shadow-4xl relative z-10 overflow-hidden"
            >
               <button 
                 onClick={() => setIsUploading(false)}
                 className="absolute top-6 right-6 p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-all text-deep-ink/40 dark:text-white/40 hover:text-tunisian-red"
               >
                 <X size={20} />
               </button>
               <div className="p-10">
                 <h3 className="text-3xl font-serif italic mb-2 dark:text-white">Capture a Moment</h3>
                 <p className="text-[10px] text-deep-ink/40 dark:text-pearl-white/40 uppercase font-black tracking-widest mb-8">Add a piece of your journey to the {city.name} trail</p>
                 
                 <form onSubmit={handleFinishUpload} className="space-y-6">
                    {/* Image Preview / Input */}
                    <div className="relative group">
                       {newMoment.url ? (
                         <div className="h-48 rounded-2xl overflow-hidden relative shadow-inner">
                            <img src={newMoment.url} className="w-full h-full object-cover" alt="Preview" />
                            <button 
                              type="button"
                              onClick={() => setNewMoment({...newMoment, url: ''})}
                              className="absolute top-4 right-4 bg-black/40 backdrop-blur-md text-white p-2 rounded-xl hover:bg-tunisian-red transition-all"
                            >
                              Reset
                            </button>
                         </div>
                       ) : (
                         <label className="h-48 border-2 border-dashed border-deep-ink/10 dark:border-white/10 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-tunisian-red/30 transition-all group">
                            <Sparkles className="text-deep-ink/10 dark:text-white/10 group-hover:text-tunisian-red transition-colors mb-4" size={48} />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-deep-ink/40 dark:text-white/40">Select Landmark Photo</span>
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = () => setNewMoment({...newMoment, url: reader.result as string});
                                  reader.readAsDataURL(file);
                                }
                              }} 
                            />
                         </label>
                       )}
                    </div>

                    <div className="space-y-4">
                       <div className="space-y-2">
                         <label className="text-[10px] uppercase font-bold tracking-widest text-tunisian-red ml-2">Linked Location</label>
                         <select 
                           value={newMoment.location}
                           onChange={e => setNewMoment({...newMoment, location: e.target.value})}
                           className="w-full bg-black/5 dark:bg-white/5 border-none rounded-xl py-3 px-5 text-sm dark:text-white focus:ring-1 focus:ring-tunisian-red"
                         >
                           <option value="">General Area</option>
                           {city.highlights.map(h => (
                             <option key={h} value={h}>{h}</option>
                           ))}
                         </select>
                       </div>

                       <div className="space-y-2">
                         <label className="text-[10px] uppercase font-bold tracking-widest text-tunisian-red ml-2">Quick Reflection</label>
                         <textarea 
                           placeholder="What made this spot special?"
                           className="w-full bg-black/5 dark:bg-white/5 border-none rounded-xl py-4 px-5 text-sm dark:text-white focus:ring-1 focus:ring-tunisian-red resize-none h-24"
                           value={newMoment.description}
                           onChange={e => setNewMoment({...newMoment, description: e.target.value})}
                         />
                       </div>
                    </div>

                    <div className="flex gap-4 pt-4">
                       <button 
                         type="submit"
                         disabled={!newMoment.url}
                         className="flex-1 bg-tunisian-red text-white py-4 rounded-xl font-bold text-xs uppercase tracking-widest shadow-xl disabled:opacity-50 disabled:grayscale transition-all hover:bg-deep-ink"
                       >
                         Save Moment
                       </button>
                    </div>
                 </form>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Share Modal */}
      <AnimatePresence>
        {showShareModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 1 }} 
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-black/80 backdrop-blur-2xl" 
               onClick={() => setShowShareModal(false)} 
            />
            <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="bg-white dark:bg-neutral-800 w-full max-w-sm rounded-[3rem] shadow-4xl relative z-10 overflow-hidden"
            >
               <div className="p-10 text-center">
                 <h3 className="text-3xl font-serif italic mb-6 dark:text-white text-center">Share {city.name}</h3>
                 <div className="grid grid-cols-2 gap-4">
                   <button 
                     onClick={() => {
                        window.open(`https://www.facebook.com/sharer/sharer.php?u=${window.location.href}`, '_blank');
                        setShowShareModal(false);
                     }}
                     className="flex flex-col items-center gap-3 p-6 bg-blue-600/5 hover:bg-blue-600 hover:text-white text-blue-600 rounded-3xl transition-all group"
                   >
                     <Facebook size={28} />
                     <span className="text-[10px] font-black uppercase tracking-widest">Facebook</span>
                   </button>
                   <button 
                     onClick={() => {
                        window.open(`https://twitter.com/intent/tweet?text=Check out ${city.name} on Tunisia Trail!&url=${window.location.href}`, '_blank');
                        setShowShareModal(false);
                     }}
                     className="flex flex-col items-center gap-3 p-6 bg-black/5 hover:bg-black hover:text-white text-black dark:text-white dark:hover:bg-white dark:hover:text-black rounded-3xl transition-all group"
                   >
                     <Twitter size={28} />
                     <span className="text-[10px] font-black uppercase tracking-widest">Twitter</span>
                   </button>
                   <button 
                     onClick={() => {
                        navigator.clipboard.writeText(window.location.href);
                        setShowShareModal(false);
                        alert("Link copied to clipboard!");
                     }}
                     className="col-span-2 flex items-center justify-center gap-3 p-6 bg-tunisian-red/5 hover:bg-tunisian-red hover:text-white text-tunisian-red rounded-3xl transition-all group"
                   >
                     <Share2 size={24} />
                     <span className="text-[10px] font-black uppercase tracking-widest">Copy Link</span>
                   </button>
                 </div>
                 <button 
                   onClick={() => setShowShareModal(false)}
                   className="mt-8 text-[10px] font-black uppercase tracking-widest text-deep-ink/20 dark:text-white/20 hover:text-tunisian-red"
                 >
                   Close
                 </button>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
