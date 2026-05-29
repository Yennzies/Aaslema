import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, MapPin, History, Bike, Backpack, Heart, Star, MessageSquare, Quote, Loader2, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { cities } from '../data/cities';

export default function Home() {
  const featuredCityIds = ['tunis', 'sousse', 'tataouine', 'jendouba', 'kairouan'];
  const featuredCities = cities.filter(city => featuredCityIds.includes(city.id))
    .sort((a, b) => featuredCityIds.indexOf(a.id) - featuredCityIds.indexOf(b.id));
  const [posts, setPosts] = useState<any[]>([]);
  const [currentPostIndex, setCurrentPostIndex] = useState(0);
  const [currentCityIndex, setCurrentCityIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [loadingPosts, setLoadingPosts] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPosts(postsData);
      setLoadingPosts(false);
    }, (error) => {
      console.error("Error fetching highlights:", error);
      setLoadingPosts(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (posts.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentPostIndex((prev) => (prev + 1) % posts.length);
    }, 6000);

    return () => clearInterval(interval);
  }, [posts.length]);

  useEffect(() => {
    const interval = setInterval(() => {
      setDirection(1);
      setCurrentCityIndex((prev) => (prev + 1) % featuredCities.length);
    }, 8000);

    return () => clearInterval(interval);
  }, [featuredCities.length]);

  const paginate = (newDirection: number) => {
    setDirection(newDirection);
    setCurrentCityIndex((prev) => (prev + newDirection + featuredCities.length) % featuredCities.length);
  };

  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 1000 : -1000,
      opacity: 0,
      scale: 0.9
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
      scale: 1
    },
    exit: (direction: number) => ({
      zIndex: 0,
       x: direction < 0 ? 1000 : -1000,
      opacity: 0,
      scale: 0.9,
      transition: { duration: 0.5 }
    })
  };

  return (
    <div className="flex flex-col gap-24 pb-24 dark:bg-neutral-900 bg-pearl-white">
      {/* Hero Section */}
      <section className="relative h-[90vh] flex items-center justify-center overflow-hidden px-4">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://i.pinimg.com/1200x/89/1f/8f/891f8f95fb74d435a3f069fe6754fc5f.jpg" 
            className="w-full h-full object-cover"
            alt="Tunisia landscape"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" />
        </div>
        <div className="relative z-10 text-center max-w-5xl">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <h1 className="text-4xl sm:text-6xl md:text-8xl text-white mb-8 leading-tight drop-shadow-2xl font-bold font-serif italic">
              Experience the <br />
              <span className="text-tunisian-red drop-shadow-none not-italic font-sans uppercase tracking-tight">Real Tunisia</span>
            </h1>
            <p className="text-lg sm:text-xl text-white/90 mb-12 max-w-2xl mx-auto font-light leading-relaxed px-4 italic">
              Your gateway to authentic Sahara trails, Mediterranean whispers, and millennia of history. Designed for the bold nomad.
            </p>
            <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
              <Link to="/planner" className="btn-primary px-12 py-4 text-sm flex items-center gap-3">
                Start Planning <ArrowRight size={20} />
              </Link>
              <Link to="/guide" className="bg-white/10 backdrop-blur-md text-white border border-white/20 px-10 py-4 rounded-full hover:bg-white/20 transition-all text-xs uppercase tracking-widest font-bold">
                Explore The Guide
              </Link>
            </div>
          </motion.div>
        </div>
        <div className="absolute bottom-12 left-0 w-full flex justify-center animate-bounce text-white/30">
          <div className="w-px h-12 bg-white/30" />
        </div>
      </section>

      {/* Value Prop Section */}
      <section className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-16">
        <div className="flex flex-col items-center text-center gap-6 group">
          <div className="w-20 h-20 bg-tunisian-red/5 rounded-[2rem] flex items-center justify-center text-tunisian-red group-hover:bg-tunisian-red group-hover:text-white transition-all duration-500 shadow-xl border border-tunisian-red/10">
            <History size={36} />
          </div>
          <h3 className="text-3xl font-serif italic dark:text-pearl-white">Ancient Legacy</h3>
          <p className="text-deep-ink/50 dark:text-pearl-white/50 font-light px-4 leading-relaxed">Walk through Carthage Roman ruins and Troglodyte caves where time stands still.</p>
        </div>
        <div className="flex flex-col items-center text-center gap-6 group">
          <div className="w-20 h-20 bg-tunisian-red/5 rounded-[2rem] flex items-center justify-center text-tunisian-red group-hover:bg-tunisian-red group-hover:text-white transition-all duration-500 shadow-xl border border-tunisian-red/10">
            <Bike size={36} />
          </div>
          <h3 className="text-3xl font-serif italic dark:text-pearl-white">Wild Tracks</h3>
          <p className="text-deep-ink/50 dark:text-pearl-white/50 font-light px-4 leading-relaxed">Endless Saharan trails and coastal routes designed for the ultimate cycling spirit.</p>
        </div>
        <div className="flex flex-col items-center text-center gap-6 group">
          <div className="w-20 h-20 bg-tunisian-red/5 rounded-[2rem] flex items-center justify-center text-tunisian-red group-hover:bg-tunisian-red group-hover:text-white transition-all duration-500 shadow-xl border border-tunisian-red/10">
            <Backpack size={36} />
          </div>
          <h3 className="text-3xl font-serif italic dark:text-pearl-white">True Nomadism</h3>
          <p className="text-deep-ink/50 dark:text-pearl-white/50 font-light px-4 leading-relaxed">Total cultural immersion. Stay in local homes, find hidden springs, live authentically.</p>
        </div>
      </section>

      {/* Top Recommendations Section */}
      <section className="max-w-7xl mx-auto px-4 w-full">
        <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-4">
          <div>
            <span className="uppercase text-xs tracking-[0.4em] text-tunisian-red font-bold flex items-center gap-2">
              <Star size={14} fill="currentColor" /> Top Recommended
            </span>
            <h2 className="text-5xl md:text-7xl mt-4 dark:text-pearl-white font-serif italic">Nomad Choice</h2>
          </div>
          <Link to="/guide" className="group flex items-center gap-3 text-tunisian-red font-bold uppercase tracking-widest text-xs">
            View All Cities <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform" />
          </Link>
        </div>

        <div className="relative group/carousel">
          <div className="relative h-[600px] md:h-[750px] overflow-visible">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={currentCityIndex}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  x: { type: "spring", stiffness: 300, damping: 30 },
                  opacity: { duration: 0.4 },
                  scale: { duration: 0.4 }
                }}
                className="absolute inset-0"
              >
                <Link to={`/guide/${featuredCities[currentCityIndex].id}`} className="block h-full">
                  <div className="relative h-full overflow-hidden rounded-[4rem] shadow-2xl">
                    <img 
                      src={featuredCities[currentCityIndex].image} 
                      alt={featuredCities[currentCityIndex].name} 
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-deep-ink via-deep-ink/20 to-transparent opacity-90" />
                    
                    <div className="absolute top-12 left-12 flex flex-col gap-4">
                      <span className="bg-tunisian-red text-white text-xs font-bold px-6 py-2.5 rounded-full shadow-lg flex items-center gap-2 w-fit">
                        <Star size={14} fill="white" /> Featured Destination
                      </span>
                      <span className="bg-white/10 backdrop-blur-xl text-white text-[10px] font-black uppercase tracking-[0.3em] px-6 py-2.5 rounded-full border border-white/20 w-fit">
                        {featuredCities[currentCityIndex].vibe}
                      </span>
                    </div>

                    <div className="absolute bottom-16 left-12 right-12 max-w-2xl">
                      <div className="hidden md:flex gap-3 mb-6">
                        {featuredCities[currentCityIndex].highlights.map(tag => (
                          <span key={tag} className="text-[10px] bg-white/15 backdrop-blur-md text-white px-4 py-2 rounded-xl border border-white/10 uppercase tracking-widest">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <h3 className="text-6xl md:text-8xl text-white font-bold mb-6 font-serif italic leading-none">{featuredCities[currentCityIndex].name}</h3>
                      <p className="text-white/70 text-lg md:text-xl font-light italic leading-relaxed max-w-xl line-clamp-2 md:line-clamp-none">
                        {featuredCities[currentCityIndex].desc}
                      </p>
                    </div>
                  </div>
                </Link>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Controls - Positioned below and clear of the card */}
          <div className="flex flex-col md:flex-row items-center justify-between mt-16 gap-8">
            <div className="flex gap-3">
              {featuredCities.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setDirection(i > currentCityIndex ? 1 : -1);
                    setCurrentCityIndex(i);
                  }}
                  className={`h-1.5 transition-all duration-500 rounded-full ${
                    i === currentCityIndex ? 'w-16 bg-tunisian-red' : 'w-4 bg-tunisian-red/20 hover:bg-tunisian-red/40'
                  }`}
                  aria-label={`Go to slide ${i + 1}`}
                />
              ))}
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => paginate(-1)}
                className="w-16 h-16 rounded-full border border-tunisian-red/10 flex items-center justify-center text-tunisian-red hover:bg-tunisian-red hover:text-white transition-all cursor-pointer bg-white shadow-sm hover:shadow-xl group"
              >
                <ArrowRight className="rotate-180 group-hover:-translate-x-1 transition-transform" size={24} />
              </button>
              <button 
                onClick={() => paginate(1)}
                className="w-16 h-16 rounded-full border border-tunisian-red/10 flex items-center justify-center text-tunisian-red hover:bg-tunisian-red hover:text-white transition-all cursor-pointer bg-white shadow-sm hover:shadow-xl group"
              >
                <ArrowRight className="group-hover:translate-x-1 transition-transform" size={24} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Community Voice / Forum Highlights */}
      <section className="bg-deep-ink py-32 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-tunisian-red rounded-full blur-[150px]" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500 rounded-full blur-[150px]" />
        </div>
        
        <div className="max-w-4xl mx-auto px-4 relative z-10">
          <div className="text-center mb-16">
            <span className="text-tunisian-red uppercase tracking-[0.4em] text-xs font-bold mb-4 block">Forum Highlights</span>
            <h2 className="text-4xl md:text-6xl text-pearl-white font-serif italic">Community Voice</h2>
          </div>

          <div className="relative min-h-[400px] flex items-center justify-center">
            {loadingPosts ? (
              <Loader2 className="animate-spin text-tunisian-red" size={40} />
            ) : posts.length > 0 ? (
              <AnimatePresence mode="wait">
                <motion.div
                  key={posts[currentPostIndex].id}
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 1.05, y: -20 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="w-full text-center"
                >
                  <Quote className="text-tunisian-red/20 mx-auto mb-8" size={60} />
                  <h3 className="text-2xl md:text-4xl text-pearl-white font-medium mb-8 leading-relaxed italic">
                    "{posts[currentPostIndex].content?.slice(0, 180)}{posts[currentPostIndex].content?.length > 180 ? '...' : ''}"
                  </h3>
                  
                  <div className="flex flex-col items-center gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full border-2 border-tunisian-red/30 p-0.5">
                        <img 
                          src={posts[currentPostIndex].userAvatar || `https://ui-avatars.com/api/?name=${posts[currentPostIndex].userName}&background=EB2D3B&color=fff`} 
                          alt={posts[currentPostIndex].userName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <div className="text-left">
                        <p className="text-pearl-white font-bold text-sm tracking-widest uppercase flex items-center gap-2">
                          {posts[currentPostIndex].userName}
                          {posts[currentPostIndex].userNationality && (
                            <span className="text-xs opacity-60">
                              <Globe size={10} className="inline mr-1" />
                              {posts[currentPostIndex].userNationality}
                            </span>
                          )}
                        </p>
                        <p className="text-tunisian-red text-[10px] font-black uppercase tracking-widest">{posts[currentPostIndex].cityName}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 mt-4">
                      <div className="flex items-center gap-2 text-pearl-white/40 text-xs font-bold">
                        <Heart size={14} className="text-tunisian-red" fill="currentColor" /> {posts[currentPostIndex].likes || 0}
                      </div>
                      <div className="flex items-center gap-2 text-pearl-white/40 text-xs font-bold">
                        <MessageSquare size={14} /> {posts[currentPostIndex].comments || 0}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="text-white/20 text-center">
                <MessageSquare size={48} className="mx-auto mb-4 opacity-10" />
                <p className="font-serif italic text-xl">Be the first to share your journey...</p>
              </div>
            )}
          </div>

          <div className="mt-16 flex justify-center gap-2">
            {posts.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPostIndex(i)}
                className={`h-1.5 transition-all duration-500 rounded-full ${
                  i === currentPostIndex ? 'w-12 bg-tunisian-red' : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          <div className="text-center mt-16">
            <Link to="/community" className="inline-flex items-center gap-2 text-tunisian-red text-xs font-black uppercase tracking-[0.3em] hover:gap-4 transition-all">
              Join the Conversation <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* AI CTA Section */}
      <section className="max-w-7xl mx-auto px-4 w-full">
        <div className="bg-deep-ink rounded-[4rem] p-12 md:p-24 relative overflow-hidden flex flex-col md:flex-row items-center gap-16 shadow-2xl border border-white/5">
           <div className="absolute top-0 right-0 w-96 h-96 bg-tunisian-red/10 rounded-full blur-[120px] -mr-48 -mt-48" />
           <div className="relative z-10 flex-1">
             <span className="text-tunisian-red uppercase tracking-[0.4em] text-xs font-bold mb-6 block">AI Intelligence</span>
             <h2 className="text-4xl sm:text-6xl text-pearl-white mb-8 font-serif italic leading-tight">Your Personal <br /><span className="text-tunisian-red not-italic font-sans font-extrabold uppercase">Tunisia Expert</span></h2>
             <p className="text-pearl-white/50 text-lg mb-10 max-w-md font-light leading-relaxed">
               Describe your dream journey. Our AI synthesizes thousands of local data points to craft your perfect path.
             </p>
             <Link to="/planner" className="btn-primary inline-flex items-center gap-3 px-10 py-5">
               Generate My Itinerary <MapPin size={22} />
             </Link>
           </div>
           <div className="flex-1 relative w-full h-[400px]">
             <div className="absolute inset-0 bg-gradient-to-br from-tunisian-red/20 to-transparent rounded-[3rem] animate-pulse" />
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm space-y-4">
                {[1, 2, 3].map(i => (
                  <motion.div 
                    key={i}
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: i * 0.2, repeat: Infinity, repeatDelay: 3 }}
                    className="bg-white/5 backdrop-blur-2xl border border-white/10 p-6 rounded-3xl flex items-center gap-4"
                  >
                     <div className="w-10 h-10 bg-tunisian-red/20 rounded-full flex items-center justify-center text-tunisian-red font-bold font-mono">{i}</div>
                     <div className="space-y-2 flex-grow">
                        <div className="h-2 w-3/4 bg-white/20 rounded-full" />
                        <div className="h-2 w-1/2 bg-white/10 rounded-full" />
                     </div>
                  </motion.div>
                ))}
             </div>
           </div>
        </div>
      </section>

      {/* Q&A Section */}
      <section className="max-w-4xl mx-auto px-4 pb-32 w-full">
        <div className="text-center mb-16">
          <span className="text-tunisian-red uppercase tracking-[0.4em] text-xs font-bold mb-4 block">Travel Knowledge</span>
          <h2 className="text-4xl md:text-6xl dark:text-pearl-white font-serif italic text-deep-ink">Common Questions</h2>
        </div>

        <div className="space-y-6">
          {[
            {
              q: "When is the best time to visit Tunisia?",
              a: "Spring (March to May) and Autumn (September to November) offer the most pleasant weather for exploring cities and ruins. Winter is perfect for the Sahara desert, while Summer is preferred for the Mediterranean beaches of the north."
            },
            {
              q: "Is Tunisia safe for solo travelers?",
              a: "Yes, Tunisia is generally very safe and welcoming. It has a long history of hospitality. Like any destination, we recommend staying aware of your surroundings in crowded markets and respecting local customs in more conservative rural areas."
            },
            {
              q: "Do I need a visa to enter?",
              a: "Many nationalities (including EU, US, Canada, and UK citizens) can enter Tunisia visa-free for up to 90 days for tourism. However, requirements change, so always verify with the nearest Tunisian consulate before your trip."
            },
            {
              q: "What's the best way to travel between cities?",
              a: "For the true nomad experience, 'Louages' (shared taxis) are the fastest and most local way to travel. Trains connect major hubs like Tunis, Sousse, and Gabès. For the bold, bike touring offers the most immersive way to see the landscape."
            },
            {
              q: "What languages are spoken?",
              a: "Tunisian Arabic (Derja) is the primary language. French is widely understood and spoken by almost everyone. English is increasingly common in tourist centers and among the younger generations."
            }
          ].map((item, i) => (
            <motion.details 
              key={i}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
              className="group bg-white dark:bg-neutral-800 border border-tunisian-red/5 rounded-[2rem] overflow-hidden hover:border-tunisian-red/20 transition-all shadow-sm hover:shadow-xl"
            >
              <summary className="flex items-center justify-between p-8 cursor-pointer list-none">
                <h3 className="text-lg md:text-xl font-serif italic dark:text-pearl-white pr-8">{item.q}</h3>
                <div className="w-10 h-10 rounded-full bg-tunisian-red/5 flex items-center justify-center text-tunisian-red group-open:rotate-180 transition-transform">
                  <ArrowRight className="rotate-90" size={20} />
                </div>
              </summary>
              <div className="px-8 pb-8">
                <p className="text-deep-ink/60 dark:text-pearl-white/60 leading-relaxed font-light italic">
                  {item.a}
                </p>
              </div>
            </motion.details>
          ))}
        </div>

        <div className="mt-16 text-center">
          <p className="text-deep-ink/40 dark:text-pearl-white/40 text-sm italic mb-6">Have more specific questions about your trip?</p>
          <Link to="/community" className="text-tunisian-red font-bold uppercase tracking-widest text-xs border-b border-tunisian-red/20 pb-2 hover:border-tunisian-red transition-all">
            Ask the Community
          </Link>
        </div>
      </section>
    </div>
  );
}
