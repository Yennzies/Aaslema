import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Bike, Backpack, Calendar, MapPin, Send, Loader2, Download, Save, Check, Map as MapIcon, Layers, Navigation, Compass, Bookmark, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { exportElementToPdf } from '../lib/pdfExport';
import { generateTripPlan, TripPlanRequest } from '../services/geminiService';
import { supabase, useAuth } from '../lib/supabase';
import { useToast } from '../components/Toast';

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
  achievement?: string;
}

interface PlannerLogistics {
  route: string;
  mode: string;
  station: string;
  tip: string;
}

function formatPlannerMarkdown(content: string, travelType?: string) {
  if (!content) return '';
  let result = content.trim();
  
  if (travelType === 'backpacking') {
    // Strip distance and terrain related lines/bullets
    result = result
      // Remove lines like "Terrain: ...", "**Terrain**: ...", "- **Terrain**: ..." (case-insensitive)
      .replace(/^[*-]?\s*\*\*?Terrain\*\*?:[^\n]*\n?/gim, '')
      .replace(/^[*-]?\s*\*\*?Distance\*\*?:[^\n]*\n?/gim, '')
      .replace(/^[*-]?\s*\*\*?Terrain Analysis\*\*?:[^\n]*\n?/gim, '')
      .replace(/^[*-]?\s*\*\*?Bikepacking Terrain Analysis\*\*?:[^\n]*\n?/gim, '')
      .replace(/^[*-]?\s*\*\*?Bikepacking Terrain\*\*?:[^\n]*\n?/gim, '')
      
      // Also match inline bold declarations just in case they don't have colons or are at the start of inline sentences
      .replace(/\*\*?Terrain\*\*?:?[^\n]*\n?/gi, '')
      .replace(/\*\*?Distance\*\*?:?[^\n]*\n?/gi, '')
      .replace(/\*\*?Terrain Analysis\*\*?:?[^\n]*\n?/gi, '')
      
      // Also match any section headers like "### Terrain" or "### Distance" and delete their content up to the next header or end of string
      .replace(/###?\s*Terrain[^\n]*\n([\s\S]*?)(?=(###?|##|$))/gi, '')
      .replace(/###?\s*Distance[^\n]*\n([\s\S]*?)(?=(###?|##|$))/gi, '')
      .replace(/###?\s*Bikepacking[^\n]*\n([\s\S]*?)(?=(###?|##|$))/gi, '');
  }

  // Ensure points like Nomadic Rest, Local Food, Secret Spots, The Mission, Local Flavour, Hidden Path are on their own paragraph and line and separated from the others
  const keyPoints = [
    'Nomadic Rest',
    'Local Food',
    'Secret Spots',
    'The Mission',
    'Local Flavour',
    'Hidden Path',
    'Accommodations & Rest',
    'Accommodations',
    'Base Camp',
    'The Setup',
    'Orientation',
    'Biker\'s Survival Guide',
    'Terrain Analysis'
  ];

  keyPoints.forEach(point => {
    const escapedPoint = point.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    // Match inline occurrences that are preceded by regular characters and aren't already separated by newlines
    const inlineRegex = new RegExp(`([^\\n])\\s*(?:[*-]\\s*)?\\*\\*${escapedPoint}\\*\\*:?`, 'gi');
    result = result.replace(inlineRegex, `$1\n\n- **${point}**:`);
  });

  return result.trim();
}

const customMarkdownComponents = {
  strong: ({ children, ...props }: any) => {
    return <strong className="font-extrabold text-tunisian-red dark:text-sahara-sand" {...props}>{children}</strong>;
  },
  h1: ({ children, ...props }: any) => (
    <h1 className="text-xl font-serif italic font-bold text-tunisian-red dark:text-tunisian-red mt-6 mb-3" {...props}>{children}</h1>
  ),
  h2: ({ children, ...props }: any) => (
    <h2 className="text-lg font-serif italic font-bold text-tunisian-red dark:text-tunisian-red mt-5 mb-2.5" {...props}>{children}</h2>
  ),
  h3: ({ children, ...props }: any) => (
    <h3 className="text-base font-serif italic font-semibold text-tunisian-red dark:text-tunisian-red mt-4 mb-2" {...props}>{children}</h3>
  ),
  p: ({ children, ...props }: any) => {
    return <p className="text-sm leading-relaxed text-deep-ink/80 dark:text-pearl-white/95 mb-4" {...props}>{children}</p>;
  },
  li: ({ children, ...props }: any) => {
    return <li className="text-sm leading-relaxed text-deep-ink/80 dark:text-pearl-white/95 mb-2 list-item list-disc ml-5 pl-1" {...props}>{children}</li>;
  },
  ul: ({ children, ...props }: any) => {
    return <ul className="my-4 space-y-1 list-disc" {...props}>{children}</ul>;
  },
  ol: ({ children, ...props }: any) => {
    return <ol className="my-4 space-y-1 list-decimal pl-5" {...props}>{children}</ol>;
  },
  a: ({ children, ...props }: any) => (
    <a className="text-tunisian-red hover:underline font-bold" {...props}>{children}</a>
  ),
  code: ({ children, ...props }: any) => (
    <code className="bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded text-xs font-mono text-tunisian-red" {...props}>{children}</code>
  )
};

export default function Planner() {
  const { showToast } = useToast();
  const { user } = useAuth();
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
  const [saved, setSaved] = useState<boolean>(() => {
    return localStorage.getItem('planner_saved') === 'true';
  });
  const [itinerary, setItinerary] = useState<string | null>(() => {
    return localStorage.getItem('planner_itinerary');
  });
  const [rawPlan, setRawPlan] = useState<string | null>(() => {
    return localStorage.getItem('planner_raw_plan');
  });
  const [mapMarkers, setMapMarkers] = useState<PlannerMarker[]>(() => {
    const savedMarkers = localStorage.getItem('planner_map_markers');
    try {
      return savedMarkers ? JSON.parse(savedMarkers) : [];
    } catch (e) {
      return [];
    }
  });
  const [logistics, setLogistics] = useState<PlannerLogistics[]>(() => {
    const savedLogistics = localStorage.getItem('planner_logistics');
    try {
      return savedLogistics ? JSON.parse(savedLogistics) : [];
    } catch (e) {
      return [];
    }
  });
  const [formData, setFormData] = useState<TripPlanRequest>(() => {
    const savedForm = localStorage.getItem('planner_form_data');
    try {
      if (savedForm) {
        return JSON.parse(savedForm);
      }
    } catch (e) {}
    return {
      travelType: 'backpacking',
      cities: JSON.parse(localStorage.getItem('planned_cities') || '[]'),
      durationDays: 7,
      startingCity: 'Tunis-Carthage Airport (TUN)'
    };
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

  useEffect(() => {
    if (itinerary) {
      localStorage.setItem('planner_itinerary', itinerary);
    } else {
      localStorage.removeItem('planner_itinerary');
    }
  }, [itinerary]);

  useEffect(() => {
    if (rawPlan) {
      localStorage.setItem('planner_raw_plan', rawPlan);
    } else {
      localStorage.removeItem('planner_raw_plan');
    }
  }, [rawPlan]);

  useEffect(() => {
    localStorage.setItem('planner_map_markers', JSON.stringify(mapMarkers));
  }, [mapMarkers]);

  useEffect(() => {
    localStorage.setItem('planner_logistics', JSON.stringify(logistics));
  }, [logistics]);

  useEffect(() => {
    localStorage.setItem('planner_form_data', JSON.stringify(formData));
  }, [formData]);

  useEffect(() => {
    localStorage.setItem('planner_saved', String(saved));
  }, [saved]);

  const [userAchievements, setUserAchievements] = useState<string[]>([]);

  useEffect(() => {
    if (!user) {
      setUserAchievements([]);
      return;
    }
    let cancelled = false;
    supabase.from('profiles').select('achievements').eq('id', user.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('Error fetching user achievements:', error.message);
        if (!cancelled) setUserAchievements(data?.achievements || []);
      });
    return () => { cancelled = true; };
  }, [user]);

  const handleToggleAchievement = async (achievementTitle: string) => {
    if (!user) {
      showToast('Sign in required', 'Please sign in to track achievements on your profile!', 'info');
      return;
    }
    const isCompleted = userAchievements.includes(achievementTitle);
    const updated = isCompleted
      ? userAchievements.filter(a => a !== achievementTitle)
      : [...userAchievements, achievementTitle];

    const { error } = await supabase.from('profiles').update({ achievements: updated }).eq('id', user.id);
    if (error) {
      console.error('Error updating achievement:', error.message);
      showToast('Update failed', 'Failed to update achievement.', 'info');
      return;
    }
    setUserAchievements(updated);
    if (!isCompleted) {
      showToast(achievementTitle, "You've successfully completed this milestone on your profile!", 'achievement');
    }
  };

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
      showToast('No destinations', 'Please select at least one city.', 'info');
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
        if (plan.trim().startsWith('{')) {
          try {
            const data = JSON.parse(plan);
            setItinerary(data.itinerary || '');
            setMapMarkers(data.markers || []);
            setLogistics(data.logistics || []);
          } catch (e) {
            console.error("Failed to parse JSON plan:", e);
            setItinerary(plan);
          }
        } else {
          // Legacy parsing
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
              console.error("Failed to parse legacy map data", e);
            }
          }
          // Strip the hidden data for display
          setItinerary(plan.replace(/---MAP_DATA_START---[\s\S]*?---MAP_DATA_END---/, '').trim());
        }
      }
      setSaved(false);
    } catch (error) {
      console.error("Generation Error:", error);
      showToast('Generation failed', 'An error occurred during generation. Please try again.', 'info');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      showToast('Sign in required', 'Please sign in to save itineraries.', 'info');
      return;
    }
    if (!rawPlan) return;

    setSaving(true);
    const { error } = await supabase.from('ai_plans').insert({
      user_id: user.id,
      title: `Trip to ${formData.cities.join(', ')}`,
      content: rawPlan,
      travel_type: formData.travelType
    });
    setSaving(false);
    if (error) {
      console.error('Error saving plan:', error.message);
      showToast('Save failed', 'Failed to save itinerary.', 'info');
      return;
    }
    setSaved(true);
  };

  const handleExportPDF = async () => {
    if (!document.getElementById('printable-trail-guide')) {
      showToast('Nothing to export', 'No printable itinerary found.', 'info');
      return;
    }
    const safeStart = (formData.startingCity || 'Trip').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
    try {
      await exportElementToPdf('printable-trail-guide', `Tunisian_Odyssey_${safeStart}_${formData.durationDays}Days.pdf`);
    } catch (err: any) {
      console.error('PDF generation error:', err);
      showToast('Export failed', 'Could not generate the PDF. Please try again.', 'info');
    }
  };

  const getDayBlocks = () => {
    if (!itinerary) return [];
    // Robust split by Markdown headers (## Day X:, # Day X:, **Day X**, etc.)
    const blocks = itinerary.split(/(?:##?#?\s*|(?:\*\*|\b))Day\s+(\d+)\s*(?::|\*\*|-|\b)/i);
    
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

  const getFallbackAchievements = () => {
    const list = [];
    const selected = formData.cities.map(c => c.toLowerCase());
    
    if (selected.some(c => c.includes('tunis') || c.includes('sidi bou said') || c.includes('carthage'))) {
      list.push({
        title: 'The Holy Medina Navigator',
        location: 'Tunis Medina',
        type: 'checkpoint'
      });
    }
    if (selected.some(c => c.includes('nabeul') || c.includes('hammamet'))) {
      list.push({
        title: 'The Cap Bon Clay Artisan',
        location: 'Cap Bon',
        type: 'checkpoint'
      });
    }
    if (selected.some(c => c.includes('bulla regia') || c.includes('jendouba') || c.includes('tabarka'))) {
      list.push({
        title: 'The Roman Underground Chronicler',
        location: 'Bulla Regia Ruins',
        type: 'checkpoint'
      });
    }
    if (selected.some(c => c.includes('douz') || c.includes('tozeur') || c.includes('desert') || c.includes('djerid') || c.includes('nefta'))) {
      list.push({
        title: 'The Sahara Dune Walker',
        location: 'Douz Desert',
        type: 'camping'
      });
    }
    if (selected.some(c => c.includes('el jem') || c.includes('mahdia') || c.includes('sousse') || c.includes('monastir'))) {
      list.push({
        title: 'The Amphitheatre Centurion',
        location: 'El Jem Amphitheatre',
        type: 'checkpoint'
      });
    }
    if (selected.some(c => c.includes('tataouine') || c.includes('matmata') || c.includes('medenine') || c.includes('chenini'))) {
      list.push({
        title: 'The Star Wars Pioneer',
        location: 'Matmata / Tataouine',
        type: 'checkpoint'
      });
    }
    
    if (list.length === 0) {
      list.push({
        title: 'Tunisian Trailblazer',
        location: formData.cities[0] || 'Tunisia',
        type: 'checkpoint'
      });
      list.push({
        title: 'Nomadic Explorer',
        location: formData.cities[formData.cities.length - 1] || 'Tunisia',
        type: 'checkpoint'
      });
    }
    return list;
  };

  const parsedAchievements = mapMarkers
    .filter(marker => marker.achievement)
    .map(marker => ({
      title: marker.achievement as string,
      location: marker.name,
      type: marker.type
    }));

  const tripAchievements = parsedAchievements.length > 0 
    ? parsedAchievements 
    : (dayBlocks.length > 0 ? getFallbackAchievements() : []);

  const googleMapsUrl = mapMarkers.length > 0 
    ? `https://www.google.com/maps/dir/${encodeURIComponent(formData.startingCity || '')}/${mapMarkers.filter(m => m.type !== 'pitstop' && m.type !== 'camping').map(m => encodeURIComponent(m.name)).join('/')}`
    : `https://www.google.com/maps/@36.7851751,10.1815323,15z`;

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 py-16 dark:text-off-white no-print">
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
          <div className="glass-card p-10 space-y-10 shadow-3xl border-none lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto overscroll-contain pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-black/10 dark:[&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-track]:bg-transparent">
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
                            className="bg-white dark:bg-neutral-900 border border-black/5 dark:border-white/10 px-4 py-3 rounded-2xl flex items-center gap-3 hover:border-tunisian-red transition-all group shadow-sm max-w-full overflow-hidden shrink-0"
                          >
                            <div className={`w-2 h-2 rounded-full shrink-0 ${
                              marker.type === 'airport' ? 'bg-blue-500' : 
                              marker.type === 'port' ? 'bg-teal-500' :
                              marker.type === 'station' ? 'bg-sahara-sand' : 
                              marker.type === 'checkpoint' ? 'bg-purple-500' :
                              marker.type === 'pitstop' ? 'bg-orange-500' :
                              marker.type === 'camping' ? 'bg-green-500' :
                              'bg-tunisian-red'}`} />
                            <div className="flex flex-col min-w-0">
                              <span className="text-[10px] font-bold dark:text-white truncate max-w-[150px] sm:max-w-[200px]" title={marker.name}>{marker.name}</span>
                              <span className="text-[8px] uppercase tracking-widest opacity-40 font-black truncate">{marker.type}</span>
                            </div>
                            <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity ml-1 shrink-0" />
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
                      <div key={i} className="bg-white dark:bg-neutral-800 p-6 rounded-[2rem] border border-black/5 dark:border-white/5 shadow-sm group hover:shadow-xl transition-all overflow-hidden break-words w-full">
                        <div className="flex justify-between items-start mb-4">
                           <div className="bg-tunisian-red/5 p-3 rounded-xl text-tunisian-red shrink-0">
                              {log.mode.toLowerCase().includes('train') ? <Layers size={18} /> : <Navigation size={18} />}
                           </div>
                           <span className="text-[9px] font-black uppercase text-deep-ink/20 dark:text-white/20">Step {i + 1}</span>
                        </div>
                        <h4 className="font-bold text-lg mb-1 dark:text-white group-hover:text-tunisian-red transition-colors truncate" title={log.route}>{log.route}</h4>
                        <p className="text-[10px] font-black uppercase tracking-widest text-tunisian-red mb-3 truncate">{log.mode}</p>
                        <div className="space-y-3 min-w-0">
                           <div className="flex gap-2 items-center">
                              <MapPin size={12} className="text-sahara-sand shrink-0" />
                              <span className="text-xs font-medium dark:text-gray-300 truncate" title={log.station}>Station: {log.station}</span>
                           </div>
                           <div className="bg-black/5 dark:bg-white/5 p-4 rounded-xl break-words">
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
                      <button 
                        onClick={handleExportPDF}
                        className="flex items-center gap-2 bg-sahara-sand hover:bg-sahara-sand/80 text-deep-ink px-5 py-3 rounded-2xl font-bold text-[10px] uppercase tracking-widest transition-all"
                        title="Export as Printable PDF for Offline Travel. Saved itineraries can also be downloaded as PDF later from your Profile."
                      >
                        <Download size={14} />
                        <span>Export PDF</span>
                      </button>
                   </div>
                </div>

                {/* Day 0: Arrival Hub */}
                {arrivalDay && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-tunisian-red text-white rounded-[3.5rem] p-10 md:p-14 shadow-2xl relative overflow-hidden break-words w-full"
                  >
                    {saved && (
                      <div className="bg-white/10 border border-white/20 rounded-3xl p-5 text-center mb-8 no-print animate-fade-in">
                        <p className="text-xs font-bold text-white flex items-center justify-center gap-2">
                          <Check size={16} className="text-sahara-sand" />
                          Itinerary saved to your Profile! You can view or download it as a PDF anytime from your Profile page.
                        </p>
                      </div>
                    )}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32" />
                    <div className="relative z-10">
                      <div className="flex items-center gap-4 mb-8">
                        <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-md shrink-0">
                          <Navigation size={32} />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-4xl font-serif italic truncate text-tunisian-red dark:text-tunisian-red">Day 0: Arrival Hub</h2>
                          <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-80 truncate">Landing & Preparation</p>
                        </div>
                      </div>
                      <div className="w-full text-left min-w-0 opacity-90 text-white leading-relaxed">
                        <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(arrivalDay.content, formData.travelType)}</ReactMarkdown>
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
                        className="bg-white dark:bg-neutral-800 p-10 rounded-[3rem] border border-black/5 dark:border-white/5 shadow-sm hover:shadow-2xl transition-all group break-words w-full"
                     >
                        <div className="flex items-center justify-between mb-6">
                           <span className="text-4xl font-serif italic text-tunisian-red opacity-20 group-hover:opacity-100 transition-opacity">0{day.dayNum}</span>
                           <div className="flex gap-2 text-deep-ink/10 dark:text-white/10 group-hover:text-sahara-sand transition-colors shrink-0">
                              {day.content.toLowerCase().includes('louage') && <Navigation size={16} />}
                              {day.content.toLowerCase().includes('train') && <Layers size={16} />}
                              {day.content.toLowerCase().includes('hostel') && <MapIcon size={16} />}
                           </div>
                        </div>
                        <div className="w-full text-left min-w-0">
                           <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(day.content, formData.travelType)}</ReactMarkdown>
                        </div>
                     </motion.div>
                   ))}
                </div>

                {/* Achievements section at the lowest part of the page */}
                {tripAchievements.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="bg-deep-ink dark:bg-neutral-850 text-white rounded-[3.5rem] p-10 md:p-14 shadow-3xl border border-white/5 space-y-10 mt-16 text-left"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-white/10">
                      <div>
                        <div className="flex items-center gap-3 text-sahara-sand mb-2">
                          <Compass className="animate-spin-slow" size={24} />
                          <span className="text-[10px] font-black uppercase tracking-[0.3em]">Journey Milestones</span>
                        </div>
                        <h3 className="text-3xl md:text-4xl font-serif italic">Achievements to Earn on This Odyssey</h3>
                        <p className="text-xs text-white/50 max-w-xl mt-2 leading-relaxed">
                          Complete these achievements on your Tunisian trails! Toggle them to instantly add or remove badges on your explorer profile.
                        </p>
                      </div>
                      
                      {/* Live Counter */}
                      <div className="bg-white/5 border border-white/10 px-6 py-4 rounded-[2rem] text-center shrink-0">
                        <span className="text-[9px] font-bold uppercase tracking-widest text-white/40 block mb-1">Profile Progress</span>
                        <div className="flex items-center gap-2 justify-center">
                          <span className="text-2xl font-black text-sahara-sand">
                            {tripAchievements.filter(ach => userAchievements.includes(ach.title)).length}
                          </span>
                          <span className="text-white/20">/</span>
                          <span className="text-lg font-bold text-white/60">{tripAchievements.length}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {tripAchievements.map((ach, idx) => {
                        const isCompleted = userAchievements.includes(ach.title);
                        // Dynamically determine icon or color matching
                        const lower = ach.title.toLowerCase();
                        let icon = '🧭';
                        if (lower.includes('airport') || lower.includes('arrival') || lower.includes('welcome')) {
                          icon = '✈️';
                        } else if (lower.includes('medina') || lower.includes('capital') || lower.includes('hostel')) {
                          icon = '🕌';
                        } else if (lower.includes('clay') || lower.includes('ceramic') || lower.includes('pottery')) {
                          icon = '🏺';
                        } else if (lower.includes('roman') || lower.includes('ruin') || lower.includes('bulla') || lower.includes('subterranean')) {
                          icon = '🏛️';
                        } else if (lower.includes('mosque') || lower.includes('pilgrim') || lower.includes('kairouan')) {
                          icon = '🕌';
                        } else if (lower.includes('coastal') || lower.includes('sea') || lower.includes('beach') || lower.includes('sentinel')) {
                          icon = '🏖️';
                        } else if (lower.includes('aqueduct') || lower.includes('temple') || lower.includes('zaghouan') || lower.includes('water')) {
                          icon = '⛲';
                        } else if (lower.includes('fragrance') || lower.includes('andalusian') || lower.includes('flower')) {
                          icon = '🌸';
                        }

                        return (
                          <div 
                            key={idx}
                            className={`p-6 rounded-[2.5rem] border transition-all flex items-start gap-4 text-left ${
                              isCompleted 
                                ? 'bg-gradient-to-br from-tunisian-red/20 to-deep-ink border-tunisian-red/40 shadow-xl' 
                                : 'bg-white/5 border-white/5 opacity-80 hover:opacity-100 hover:border-white/10'
                            }`}
                          >
                            {/* Toggle / Check Checkbox */}
                            <button
                              onClick={() => handleToggleAchievement(ach.title)}
                              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                                isCompleted 
                                  ? 'bg-tunisian-red border-tunisian-red text-white shadow-lg shadow-tunisian-red/30 hover:scale-105' 
                                  : 'border-white/10 hover:border-sahara-sand/50 bg-white/5 text-white/20'
                              }`}
                              title={isCompleted ? "Mark as incomplete" : "Mark as completed!"}
                            >
                              {isCompleted ? <Check size={14} strokeWidth={3} /> : <div className="w-2 h-2 rounded-full bg-white/20" />}
                            </button>

                            {/* Badge Emoji Container */}
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl border shadow-inner shrink-0 ${
                              isCompleted 
                                ? 'bg-tunisian-red/10 border-tunisian-red/20 text-white' 
                                : 'bg-white/5 border-white/10 grayscale text-white/30'
                            }`}>
                              {icon}
                            </div>

                            {/* Text Info */}
                            <div className="min-w-0 flex-1">
                              <span className={`text-[8px] uppercase tracking-widest font-black block mb-1 ${isCompleted ? 'text-sahara-sand' : 'text-white/30'}`}>
                                {ach.type ? `${ach.type} Achievement` : 'Journey Milestone'}
                              </span>
                              <h4 className={`font-bold text-sm leading-snug ${isCompleted ? 'text-white' : 'text-white/70'}`} title={ach.title}>
                                {ach.title}
                              </h4>
                              <p className="text-[10px] text-white/40 leading-relaxed mt-2 flex items-center gap-1">
                                <MapPin size={10} className="text-sahara-sand" /> {ach.location}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Printable PDF / Trail Guide Section (Hidden on screen, shown in print) */}
      {dayBlocks.length > 0 && (
        <div id="printable-trail-guide" className="hidden print:block p-8 bg-white text-black font-sans leading-relaxed max-w-4xl mx-auto">
          {/* Print specific style overrides */}
          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              body {
                background: white !important;
                color: black !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
              }
              /* Hide all screen elements */
              #root > div, nav, footer, button, .screen-only, header, .print-hide, #leaflet-map-container, .glass-card, .lg\\:col-span-4, .lg\\:sticky, .print-hide-button, .navbar {
                display: none !important;
              }
              /* Explicitly show printable container */
              #printable-trail-guide {
                display: block !important;
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                visibility: visible !important;
              }
              .print-break-avoid {
                page-break-inside: avoid;
                break-inside: avoid;
              }
            }
          ` }} />

          {/* Header */}
          <div className="border-b-4 border-black pb-6 mb-8 text-center">
            <h1 className="text-4xl font-serif font-black uppercase tracking-tight text-black">TUNISIAN ODYSSEY</h1>
            <p className="text-xs uppercase font-bold tracking-[0.4em] text-gray-600 mt-1">Daily Trail Guide & Milestones</p>
            <div className="flex justify-center gap-6 mt-4 text-[11px] font-mono text-gray-500 uppercase">
              <span><strong>Style:</strong> {formData.travelType}</span>
              <span>•</span>
              <span><strong>Duration:</strong> {formData.durationDays} Days</span>
              <span>•</span>
              <span><strong>Start:</strong> {formData.startingCity}</span>
              <span>•</span>
              <span><strong>Destinations:</strong> {formData.cities.join(', ')}</span>
            </div>
          </div>

          {/* Day 0: Arrival Hub */}
          {arrivalDay && (
            <div className="mb-8 border-b border-gray-200 pb-6 print-break-avoid">
              <h2 className="text-xl font-bold uppercase tracking-wide border-b-2 border-black pb-1 mb-3">Day 0: Landing & Preparation</h2>
              <div className="text-sm text-gray-800 space-y-2">
                <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(arrivalDay.content, formData.travelType)}</ReactMarkdown>
              </div>
            </div>
          )}

          {/* Daily Itinerary */}
          <div className="space-y-8">
            <h2 className="text-2xl font-bold uppercase tracking-widest border-b-2 border-black pb-1 mb-4">Daily Trail Itinerary</h2>
            {trailDays.map((day) => (
              <div key={day.dayNum} className="print-break-avoid border-b border-gray-200 pb-6">
                <h3 className="text-lg font-bold text-black border-l-4 border-black pl-3 mb-3">
                  DAY 0{day.dayNum}
                </h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(day.content, formData.travelType)}</ReactMarkdown>
                </div>
              </div>
            ))}
          </div>

          {/* Logistics & Transport */}
          {logistics.length > 0 && (
            <div className="mt-12 print-break-avoid">
              <h2 className="text-xl font-bold uppercase tracking-widest border-b-2 border-black pb-1 mb-4">Logistics & Transport Guide</h2>
              <div className="grid grid-cols-1 gap-4">
                {logistics.map((log, i) => (
                  <div key={i} className="border border-gray-300 p-4 rounded-lg">
                    <div className="flex justify-between items-start font-bold text-sm mb-1">
                      <span>{log.route}</span>
                      <span className="text-xs font-mono uppercase text-gray-500">{log.mode}</span>
                    </div>
                    <p className="text-xs text-gray-600 font-mono mb-2">Station: {log.station}</p>
                    <p className="text-xs italic text-gray-700">"{log.tip}"</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Achievements Checklist */}
          {tripAchievements.length > 0 && (
            <div className="mt-12 print-break-avoid">
              <h2 className="text-xl font-bold uppercase tracking-widest border-b-2 border-black pb-1 mb-4">Odyssey Achievements Checklist</h2>
              <p className="text-xs text-gray-500 mb-4">Track your milestones and completed achievements on the trail.</p>
              <div className="grid grid-cols-2 gap-4">
                {tripAchievements.map((ach, idx) => {
                  const isCompleted = userAchievements.includes(ach.title);
                  return (
                    <div key={idx} className="border border-gray-300 p-3 rounded-lg flex items-center gap-3">
                      <div className="w-5 h-5 border-2 border-black rounded flex items-center justify-center font-bold text-xs shrink-0">
                        {isCompleted ? '✓' : ''}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-xs truncate text-black">{ach.title}</h4>
                        <p className="text-[10px] text-gray-600">{ach.location}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="mt-12 border-t border-gray-300 pt-6 text-center text-[10px] font-mono text-gray-400">
            <span>Generated via Tunisian Odyssey AI Planner • Keep Tunisia Clean - Pack It In, Pack It Out.</span>
          </div>
        </div>
      )}
    </>
  );
}
