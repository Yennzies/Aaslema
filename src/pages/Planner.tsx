import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Bike, Backpack, Calendar, MapPin, Send, Loader2, Download, Save, Check, Map as MapIcon, Layers, Navigation, Compass, Bookmark, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { generateTripPlan, TripPlanRequest } from '../services/geminiService';
import { auth, db } from '../lib/firebase';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';

// Fix Leaflet icons (removed as we use Google Maps launcher)

const AVAILABLE_CITIES = [
  'Tunis', 'Ariana', 'Ben Arous', 'Manouba', 'Nabeul', 'Zaghouan', 
  'Bizerte', 'Béja', 'Jendouba', 'Siliana', 'Kef', 'Sousse', 
  'Monastir', 'Mahdia', 'Sfax', 'Kairouan', 'Kasserine', 'Sidi Bouzid', 
  'Gabès', 'Medenine', 'Tataouine', 'Gafsa', 'Tozeur', 'Kebili'
];

interface PlannerMarker {
  name: string;
  lat: number;
  lng: number;
  type: string;
}

interface PlannerLogistics {
  route: string;
  mode: string;
  station: string;
  tip: string;
}

export default function Planner() {
  const [loading, setLoading] = useState(false);
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const LOADING_MESSAGES = [
    "Consulting the Louage schedules...",
    "Finding the best hidden gems in Tunisia...",
    "Mapping your coastal route...",
    "Calculating bike-friendly paths...",
    "Curating authentic guest houses...",
    "Finalizing your Mediterranean odyssey..."
  ];

  useEffect(() => {
    let interval: any;
    if (loading) {
      interval = setInterval(() => {
        setLoadingMessageIndex(prev => (prev + 1) % LOADING_MESSAGES.length);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [itinerary, setItinerary] = useState<string | null>(null);
  const [rawPlan, setRawPlan] = useState<string | null>(null);
  const [mapMarkers, setMapMarkers] = useState<PlannerMarker[]>([]);
  const [logistics, setLogistics] = useState<PlannerLogistics[]>([]);
  const [formData, setFormData] = useState<TripPlanRequest>({
    travelType: 'backpacking',
    cities: JSON.parse(localStorage.getItem('planned_cities') || '[]'),
    durationDays: 7,
    startingCity: 'Tunis-Carthage Airport (TUN)'
  });

  const AIRPORTS = [
    'Tunis-Carthage Airport (TUN)',
    'Monastir Habib Bourguiba Airport (MIR)',
    'Enfidha-Hammamet Airport (NBE)',
    'Djerba-Zarzis Airport (DJE)',
    'Tozeur-Nefta Airport (TOE)'
  ];

  const PORTS = [
    'Port of La Goulette (Tunis)',
    'Port of Rades',
    'Port of Bizerte',
    'Port of Sousse',
    'Port of Zarzis'
  ];

  const STARTING_POINTS = formData.travelType === 'bikepacking' ? PORTS : AIRPORTS;

  useEffect(() => {
    // Reset starting city if it's not in the new list when travel type changes
    if (!STARTING_POINTS.includes(formData.startingCity || '')) {
      setFormData(prev => ({ ...prev, startingCity: STARTING_POINTS[0] }));
    }
  }, [formData.travelType]);

  useEffect(() => {
    localStorage.setItem('planned_cities', JSON.stringify(formData.cities));
  }, [formData.cities]);

  const toggleCity = (city: string) => {
    setFormData(prev => ({
      ...prev,
      cities: prev.cities.includes(city) 
        ? prev.cities.filter(c => c !== city)
        : [...prev.cities, city]
    }));
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (formData.cities.length === 0) {
      alert('Please select at least one city.');
      return;
    }
    setLoading(true);
    setItinerary(null);
    setMapMarkers([]);
    setLogistics([]);
    
    try {
      const plan = await generateTripPlan(formData);
      setRawPlan(plan);
      
      // Parse map data if it exists
      if (plan) {
         const markerMatch = plan.match(/---MAP_DATA_START---([\s\S]*?)---MAP_DATA_END---/);
         if (markerMatch && markerMatch[1]) {
           try {
             let cleanedJson = markerMatch[1].trim();
             // Remove markdown code blocks if the model included them
             if (cleanedJson.startsWith('```')) {
               cleanedJson = cleanedJson.replace(/^```[a-z]*\n/i, '').replace(/\n```$/m, '').trim();
             }
             const data = JSON.parse(cleanedJson);
             setMapMarkers(data.markers || []);
             setLogistics(data.logistics || []);
           } catch (e) {
             console.error("Failed to parse map data", e);
           }
         }
         // Strip the hidden data for display
         setItinerary(plan.replace(/---MAP_DATA_START---[\s\S]*?---MAP_DATA_END---/, '').trim());
      }
      setSaved(false);
    } catch (error) {
      console.error("Generation Error:", error);
      alert('An error occurred during generation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!auth.currentUser) {
      alert('Please sign in to save itineraries.');
      return;
    }
    if (!rawPlan) return;

    setSaving(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        aiPlans: arrayUnion({
          id: Date.now().toString(),
          title: `Trip to ${formData.cities.join(', ')}`,
          content: rawPlan,
          date: new Date().toISOString(),
          type: formData.travelType
        })
      });
      setSaved(true);
    } catch (error) {
      console.error("Error saving plan:", error);
      alert('Failed to save itinerary.');
    } finally {
      setSaving(false);
    }
  };

  const getDayBlocks = () => {
    if (!itinerary) return [];
    // Split by Markdown headers (## Day X: [Title])
    // The regex looks for ## Day 0, ## Day 1, etc.
    const blocks = itinerary.split(/##\s+Day\s+(\d+):?\s*/i);
    
    const dayData = [];
    // Day 0 is usually the first capture group if the itinerary starts with it
    // The split result is [pre-text, "0", content, "1", content...]
    for (let i = 1; i < blocks.length; i += 2) {
      const dayNum = blocks[i];
      const content = blocks[i+1]?.trim();
      if (content) {
        dayData.push({ dayNum: parseInt(dayNum), content });
      }
    }
    return dayData;
  };

  const dayBlocks = getDayBlocks();
  const arrivalDay = dayBlocks.find(d => d.dayNum === 0);
  const trailDays = dayBlocks.filter(d => d.dayNum > 0);

  const googleMapsUrl = mapMarkers.length > 0 
    ? `https://www.google.com/maps/dir/${encodeURIComponent(formData.startingCity || '')}/${mapMarkers.filter(m => m.type !== 'pitstop' && m.type !== 'camping').map(m => encodeURIComponent(m.name)).join('/')}`
    : `https://www.google.com/maps/@36.7851751,10.1815323,15z`;

  return (
    <div className="max-w-7xl mx-auto px-4 py-16 dark:text-off-white">
      <div className="text-center mb-24 max-w-3xl mx-auto px-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-3 bg-sahara-sand/10 text-sahara-sand px-6 py-2 rounded-full text-xs font-bold tracking-[0.3em] uppercase mb-8"
        >
          <Sparkles size={14} /> AI Curator
        </motion.div>
        <h1 className="text-5xl md:text-7xl font-serif italic mb-6 dark:text-white leading-tight">Your Tunisian <br/><span className="text-tunisian-red">Odyssey</span> Awaits</h1>
        <p className="text-xl text-deep-ink/40 dark:text-off-white/40 font-light">Craft a path through the Mediterranean's most soulful landscape.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Planner Controls */}
        <div className="lg:col-span-4 lg:sticky lg:top-32 space-y-8">
          <div className="glass-card p-10 space-y-10 shadow-3xl border-none">
            <div className="space-y-6">
              <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red flex items-center gap-2">
                <Navigation size={14} /> Arrival Hub ({formData.travelType === 'bikepacking' ? 'Port' : 'Airport'})
              </label>
              <div className="space-y-2">
                {STARTING_POINTS.map(point => (
                  <button
                    key={point}
                    onClick={() => setFormData({...formData, startingCity: point})}
                    className={`w-full text-left p-4 rounded-2xl text-[10px] font-bold transition-all border ${formData.startingCity === point ? 'bg-tunisian-red text-white border-tunisian-red shadow-lg' : 'bg-black/5 dark:bg-white/5 border-transparent text-deep-ink/40 dark:text-white/40 hover:bg-black/10'}`}
                  >
                    {point}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <label className="text-xs uppercase font-black tracking-widest text-tunisian-red flex items-center gap-2">
                <Compass size={14} /> Adventure Style
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setFormData({ ...formData, travelType: 'backpacking' })}
                  className={`flex flex-col items-center gap-4 p-6 rounded-[2rem] transition-all border-2 ${formData.travelType === 'backpacking' ? 'border-tunisian-red bg-tunisian-red/5' : 'border-black/5 dark:border-white/5 hover:border-tunisian-red/30'}`}
                >
                  <Backpack className={formData.travelType === 'backpacking' ? 'text-tunisian-red' : 'text-deep-ink/20'} size={32} />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Backpacker</span>
                </button>
                <button
                  onClick={() => setFormData({ ...formData, travelType: 'bikepacking' })}
                  className={`flex flex-col items-center gap-4 p-6 rounded-[2rem] transition-all border-2 ${formData.travelType === 'bikepacking' ? 'border-tunisian-red bg-tunisian-red/5' : 'border-black/5 dark:border-white/5 hover:border-tunisian-red/30'}`}
                >
                  <Bike className={formData.travelType === 'bikepacking' ? 'text-tunisian-red' : 'text-deep-ink/20'} size={32} />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Bikepacker</span>
                </button>
              </div>
            </div>

            <div className="space-y-6">
              <label className="text-xs uppercase font-black tracking-widest text-tunisian-red">Duration ({formData.durationDays} Days)</label>
              <div className="flex items-center gap-4">
                 <input
                   type="range"
                   min="1"
                   max="14"
                   value={formData.durationDays}
                   onChange={(e) => setFormData({ ...formData, durationDays: parseInt(e.target.value) })}
                   className="w-full accent-tunisian-red"
                 />
                 <span className="font-serif italic text-2xl w-8">{formData.durationDays}</span>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <label className="text-xs uppercase font-black tracking-widest text-tunisian-red">Destinations</label>
                <span className="text-[10px] font-bold text-deep-ink/40">{formData.cities.length} selected</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_CITIES.map(city => (
                  <button
                    key={city}
                    onClick={() => toggleCity(city)}
                    className={`px-4 py-2 rounded-xl text-[10px] font-bold transition-all border-2 ${formData.cities.includes(city) ? 'bg-tunisian-red border-tunisian-red text-white' : 'border-black/5 dark:border-white/5 hover:border-tunisian-red/30 dark:text-off-white'}`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => handleGenerate()}
              disabled={loading}
              className="w-full btn-primary py-6 flex items-center justify-center gap-3 text-xs tracking-[0.2em] shadow-2xl disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" /> : <Send size={18} />}
              {loading ? 'CURATING...' : 'GENERATE TRIP'}
            </button>
          </div>
        </div>

        {/* Results Pane */}
        <div className="lg:col-span-8 space-y-12">
          {!itinerary && !loading && (
            <div className="h-[600px] flex flex-col items-center justify-center text-center p-12 border-4 border-dashed border-deep-ink/10 dark:border-white/10 rounded-[4rem]">
              <div className="bg-tunisian-red/10 p-10 rounded-full mb-8">
                <Navigation size={64} className="text-tunisian-red animate-pulse" />
              </div>
              <h3 className="text-3xl font-serif italic mb-4">Awaiting Your Selections</h3>
              <p className="max-w-xs text-xs uppercase tracking-[0.2em] font-bold text-deep-ink/40 leading-relaxed mb-8">Your custom roadmap will blossom here in seconds.</p>
              <div className="flex gap-4">
                 <div className="flex items-center gap-2 text-[10px] font-bold text-sahara-sand"><div className="w-2 h-2 bg-sahara-sand rounded-full" /> Transport Stations</div>
                 <div className="flex items-center gap-2 text-[10px] font-bold text-tunisian-red"><div className="w-2 h-2 bg-tunisian-red rounded-full" /> Local Sights</div>
              </div>
            </div>
          )}

          {loading && (
            <div className="space-y-8">
               <div className="h-[600px] rounded-[4rem] bg-black/5 dark:bg-white/5 animate-pulse overflow-hidden relative border-2 border-sahara-sand/10">
                  <div className="absolute inset-0 flex items-center justify-center flex-col gap-6 p-12 text-center">
                     <div className="relative">
                        <Loader2 className="animate-spin text-tunisian-red" size={64} />
                        <motion.div 
                          animate={{ scale: [1, 1.2, 1] }} 
                          transition={{ repeat: Infinity, duration: 2 }}
                          className="absolute inset-0 bg-tunisian-red/10 rounded-full blur-2xl" 
                        />
                     </div>
                     <AnimatePresence mode="wait">
                       <motion.p 
                         key={loadingMessageIndex}
                         initial={{ opacity: 0, y: 10 }}
                         animate={{ opacity: 1, y: 0 }}
                         exit={{ opacity: 0, y: -10 }}
                         className="text-sm font-bold uppercase tracking-[0.2em] text-sahara-sand font-serif italic"
                       >
                         {LOADING_MESSAGES[loadingMessageIndex]}
                       </motion.p>
                     </AnimatePresence>
                     <p className="text-[10px] text-deep-ink/20 dark:text-white/20 uppercase font-black tracking-widest mt-4">Generating high-precision map data...</p>
                  </div>
               </div>
            </div>
          )}

          {itinerary && (
            <div className="space-y-12">
              {/* Map Expansion */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-deep-ink dark:bg-neutral-800 rounded-[4rem] p-4 shadow-3xl overflow-hidden"
              >
                  <div className="h-[500px] w-full rounded-[3.5rem] overflow-hidden bg-pearl-white dark:bg-neutral-900 shadow-2xl border border-black/5 relative group flex items-center justify-center">
                    {/* Google Maps Background Suggestion */}
                    <div className="absolute inset-0 bg-[url('https://www.google.com/maps/vt/pb=!1m4!1m3!1i12!2i2365!3i1560!2m3!1e0!2sm!3i667087955!3m8!2sen!3stn!5e1105!12m4!1e68!2m2!1sset!2sRoadmap!4e0!5m1!1f2!16m1!1e1!17m1!1e3!20m2!1e3!2e1!31m1!1e29!34h1!35m2!1e5!1e2&authuser=0')] opacity-30 grayscale group-hover:grayscale-0 group-hover:opacity-50 transition-all duration-700" />
                    
                    <div className="relative z-10 text-center px-8">
                       <div className="w-24 h-24 bg-white dark:bg-neutral-800 rounded-full flex items-center justify-center mx-auto mb-8 shadow-2xl">
                          <MapIcon size={40} className="text-blue-600" />
                       </div>
                       <h4 className="text-4xl font-serif italic mb-4 dark:text-white">Active Roadmap</h4>
                       <p className="text-xs text-deep-ink/60 dark:text-white/60 mb-8 max-w-sm mx-auto uppercase tracking-widest font-black leading-loose">
                         We've built your trail using Google Maps data for hyper-accurate navigation and travel times.
                       </p>
                       
                       <a 
                          href={googleMapsUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          className="inline-flex items-center gap-4 bg-blue-600 text-white px-10 py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-[0_20px_50px_rgba(37,99,235,0.4)] hover:scale-105 active:scale-95 transition-all group"
                       >
                          <MapPin size={20} className="group-hover:animate-bounce" />
                          Launch Full Route
                       </a>
                    </div>
                  </div>
                  
                  {/* Trail Pins / Bookmarks */}
                  {mapMarkers.length > 0 && (
                    <div className="px-6 pb-6 lg:px-12 lg:pb-12">
                      <div className="flex items-center gap-2 mb-6">
                        <Bookmark size={16} className="text-tunisian-red" />
                        <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-deep-ink/40 dark:text-white/40">Trail Pins & Bookmarks</h5>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {mapMarkers.map((marker, idx) => (
                          <a 
                            key={idx}
                            href={`https://www.google.com/maps/search/?api=1&query=${marker.lat},${marker.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-white dark:bg-neutral-900 border border-black/5 dark:border-white/10 px-4 py-3 rounded-2xl flex items-center gap-3 hover:border-tunisian-red transition-all group shadow-sm"
                          >
                            <div className={`w-2 h-2 rounded-full ${
                              marker.type === 'airport' ? 'bg-blue-500' : 
                              marker.type === 'port' ? 'bg-teal-500' :
                              marker.type === 'station' ? 'bg-sahara-sand' : 
                              marker.type === 'checkpoint' ? 'bg-purple-500' :
                              marker.type === 'pitstop' ? 'bg-orange-500' :
                              marker.type === 'camping' ? 'bg-green-500' :
                              'bg-tunisian-red'}`} />
                            <div className="flex flex-col">
                              <span className="text-[10px] font-bold dark:text-white">{marker.name}</span>
                              <span className="text-[8px] uppercase tracking-widest opacity-40 font-black">{marker.type}</span>
                            </div>
                            <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity ml-1" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between px-10 py-6 text-white border-t border-white/5">
                    <div className="flex items-center gap-3">
                       <Navigation size={18} className="text-tunisian-red" />
                       <span className="text-[10px] font-bold uppercase tracking-[0.3em]">Route Visualization</span>
                    </div>
                    <p className="text-[10px] text-white/40 uppercase font-bold tracking-widest">Interactive Plotting</p>
                  </div>
              </motion.div>

              {/* Logistics & Transport Section */}
              {logistics.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-sahara-sand/10 border border-sahara-sand/20 rounded-[3.5rem] p-8 md:p-12 space-y-8"
                >
                  <div className="flex items-center gap-4 text-sahara-sand">
                    <div className="bg-sahara-sand text-deep-ink p-4 rounded-[1.5rem]">
                       <Navigation size={28} />
                    </div>
                     <div>
                       <h3 className="text-3xl font-serif italic">Logistics & Transport</h3>
                       <p className="text-[10px] font-black uppercase tracking-widest opacity-60">The backbone of your journey</p>
                     </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {logistics.map((log, i) => (
                      <div key={i} className="bg-white dark:bg-neutral-800 p-6 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm group hover:shadow-xl transition-all">
                        <div className="flex justify-between items-start mb-4">
                           <div className="bg-tunisian-red/5 p-3 rounded-xl text-tunisian-red">
                              {log.mode.toLowerCase().includes('train') ? <Layers size={18} /> : <Navigation size={18} />}
                           </div>
                           <span className="text-[9px] font-black uppercase text-deep-ink/20 dark:text-white/20">Step {i + 1}</span>
                        </div>
                        <h4 className="font-bold text-lg mb-1 dark:text-white group-hover:text-tunisian-red transition-colors">{log.route}</h4>
                        <p className="text-[10px] font-black uppercase tracking-widest text-tunisian-red mb-3">{log.mode}</p>
                        <div className="space-y-3">
                           <div className="flex gap-2">
                              <MapPin size={12} className="text-sahara-sand shrink-0" />
                              <span className="text-xs font-medium dark:text-gray-300">Station: {log.station}</span>
                           </div>
                           <div className="bg-black/5 dark:bg-white/5 p-4 rounded-xl">
                              <p className="text-[10px] italic leading-relaxed text-deep-ink/40 dark:text-white/40">"{log.tip}"</p>
                           </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Itinerary Display */}
              <div className="space-y-12">
                <div className="flex items-center justify-between sticky top-4 z-40 bg-pearl-white/80 dark:bg-neutral-900/80 backdrop-blur-xl p-4 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-xl">
                   <div className="flex items-center gap-4 ml-2">
                      <div className="bg-tunisian-red text-white p-3 rounded-2xl">
                        <Calendar size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-xs tracking-tight dark:text-white">Generated Trail Guide</h4>
                        <p className="text-[9px] uppercase font-bold text-tunisian-red tracking-widest">{formData.durationDays} Day {formData.travelType} Odyssey</p>
                      </div>
                   </div>
                   <div className="flex gap-2">
                      <button 
                        onClick={handleSave}
                        disabled={saved || saving}
                        className={`flex items-center gap-3 px-6 py-3 rounded-2xl font-bold text-[10px] uppercase tracking-widest transition-all ${saved ? 'bg-green-500 text-white' : 'bg-deep-ink dark:bg-neutral-800 text-white hover:bg-tunisian-red'}`}
                      >
                         {saving ? <Loader2 size={14} className="animate-spin" /> : saved ? <Check size={14} /> : <Save size={14} />}
                         {saving ? 'Saving...' : saved ? 'Saved' : 'Save Plan'}
                      </button>
                      <button className="bg-sahara-sand text-deep-ink px-4 py-3 rounded-2xl font-bold text-[10px] uppercase tracking-widest">
                        <Download size={14} />
                      </button>
                   </div>
                </div>

                {/* Day 0: Arrival Hub */}
                {arrivalDay && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-tunisian-red text-white rounded-[3.5rem] p-10 md:p-14 shadow-2xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32" />
                    <div className="relative z-10">
                      <div className="flex items-center gap-4 mb-8">
                        <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-md">
                          <Navigation size={32} />
                        </div>
                        <div>
                          <h2 className="text-4xl font-serif italic">Day 0: Arrival Hub</h2>
                          <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-80">Landing & Preparation</p>
                        </div>
                      </div>
                      <div className="prose prose-invert max-w-none prose-sm font-medium leading-relaxed opacity-90">
                        <ReactMarkdown>{arrivalDay.content}</ReactMarkdown>
                      </div>
                    </div>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   {trailDays.map((day, i) => (
                     <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        key={day.dayNum} 
                        className="bg-white dark:bg-neutral-800 p-10 rounded-[3rem] border border-black/5 dark:border-white/5 shadow-sm hover:shadow-2xl transition-all group"
                     >
                        <div className="flex items-center justify-between mb-6">
                           <span className="text-4xl font-serif italic text-tunisian-red opacity-20 group-hover:opacity-100 transition-opacity">0{day.dayNum}</span>
                           <div className="flex gap-2 text-deep-ink/10 dark:text-white/10 group-hover:text-sahara-sand transition-colors">
                              {day.content.toLowerCase().includes('louage') && <Navigation size={16} />}
                              {day.content.toLowerCase().includes('train') && <Layers size={16} />}
                              {day.content.toLowerCase().includes('hostel') && <MapIcon size={16} />}
                           </div>
                        </div>
                        <div className="prose prose-stone dark:prose-invert max-w-none">
                           <ReactMarkdown>{day.content}</ReactMarkdown>
                        </div>
                     </motion.div>
                   ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
