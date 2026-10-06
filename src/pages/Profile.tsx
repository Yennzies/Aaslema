import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Settings, 
  Map as MapIcon, 
  CheckCircle, 
  Navigation, 
  Star,
  LogOut,
  Camera,
  Globe,
  ArrowLeft,
  X,
  Check,
  Loader2,
  Calendar,
  FileText,
  Trash2,
  AlertTriangle,
  Heart,
  MessageSquare,
  MapPin,
  Bookmark,
  ExternalLink,
  Download
} from 'lucide-react';
import { supabase, useAuth, uploadImage, mapPost, POST_SELECT, Post } from '../lib/supabase';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { cities } from '../data/cities';
import ReactMarkdown from 'react-markdown';
import Select from 'react-select';
import { createPortal } from 'react-dom';
import { exportElementToPdf } from '../lib/pdfExport';

const COUNTRIES = [
  { label: 'Tunisia', value: 'Tunisia', emoji: '🇹🇳' },
  { label: 'France', value: 'France', emoji: '🇫🇷' },
  { label: 'Germany', value: 'Germany', emoji: '🇩🇪' },
  { label: 'Italy', value: 'Italy', emoji: '🇮🇹' },
  { label: 'Spain', value: 'Spain', emoji: '🇪🇸' },
  { label: 'United Kingdom', value: 'United Kingdom', emoji: '🇬🇧' },
  { label: 'United States', value: 'United States', emoji: '🇺🇲' },
  { label: 'Canada', value: 'Canada', emoji: '🇨🇦' },
  { label: 'Algeria', value: 'Algeria', emoji: '🇩🇿' },
  { label: 'Morocco', value: 'Morocco', emoji: '🇲🇦' },
  { label: 'Libya', value: 'Libya', emoji: '🇱🇾' },
  { label: 'Switzerland', value: 'Switzerland', emoji: '🇨🇭' },
  { label: 'Belgium', value: 'Belgium', emoji: '🇧🇪' },
  { label: 'Netherlands', value: 'Netherlands', emoji: '🇳🇱' },
  { label: 'UAE', value: 'UAE', emoji: '🇦🇪' },
  { label: 'Turkey', value: 'Turkey', emoji: '🇹🇷' },
  { label: 'Saudi Arabia', value: 'Saudi Arabia', emoji: '🇸🇦' },
  { label: 'Japan', value: 'Japan', emoji: '🇯🇵' },
  { label: 'South Korea', value: 'South Korea', emoji: '🇰🇷' },
  { label: 'Australia', value: 'Australia', emoji: '🇦🇺' },
  { label: 'Brazil', value: 'Brazil', emoji: '🇧🇷' },
  { label: 'Mexico', value: 'Mexico', emoji: '🇲🇽' }
];
const ALL_ACHIEVEMENTS = [
  {
    id: 'medina_navigator',
    title: 'The Holy Medina Navigator',
    desc: 'Explore the historic alleys of the Tunis Medina and find the Nomads Hostel.',
    icon: '🕌',
    badgeColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
  },
  {
    id: 'clay_artisan',
    title: 'The Cap Bon Clay Artisan',
    desc: 'Visit the Nabeul Ceramic Quarter and try your hands at clay pottery.',
    icon: '🏺',
    badgeColor: 'bg-amber-500/10 text-amber-500 border-amber-500/20'
  },
  {
    id: 'underground_chronicler',
    title: 'The Roman Underground Chronicler',
    desc: 'Descend into the underground Roman villas and ruins of Bulla Regia.',
    icon: '🏛️',
    badgeColor: 'bg-blue-500/10 text-blue-500 border-blue-500/20'
  },
  {
    id: 'sahara_walker',
    title: 'The Sahara Dune Walker',
    desc: 'Trek into the golden sand dunes of Douz and spend a night under the desert sky.',
    icon: '🏜️',
    badgeColor: 'bg-orange-500/10 text-orange-500 border-orange-500/20'
  },
  {
    id: 'colosseum_gladiator',
    title: 'The Amphitheatre Centurion',
    desc: 'Stand inside the majestic, sun-drenched arches of the El Jem Colosseum.',
    icon: '🛡️',
    badgeColor: 'bg-rose-500/10 text-rose-500 border-rose-500/20'
  },
  {
    id: 'star_wars_pioneer',
    title: 'The Star Wars Pioneer',
    desc: 'Visit Luke Skywalker\'s childhood homestead in Tatouine/Matmata.',
    icon: '🛸',
    badgeColor: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
  }
];

const getCustomAchievementDetails = (title: string) => {
  let icon = '🏅';
  let color = 'bg-tunisian-red/10 text-tunisian-red border-tunisian-red/20';
  const lower = title.toLowerCase();
  if (lower.includes('airport') || lower.includes('arrival') || lower.includes('welcome')) {
    icon = '✈️';
    color = 'bg-blue-500/10 text-blue-500 border-blue-500/20';
  } else if (lower.includes('medina') || lower.includes('capital') || lower.includes('hostel')) {
    icon = '🕌';
    color = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
  } else if (lower.includes('clay') || lower.includes('ceramic') || lower.includes('pottery')) {
    icon = '🏺';
    color = 'bg-amber-500/10 text-amber-500 border-amber-500/20';
  } else if (lower.includes('roman') || lower.includes('ruin') || lower.includes('bulla') || lower.includes('subterranean')) {
    icon = '🏛️';
    color = 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20';
  } else if (lower.includes('mosque') || lower.includes('pilgrim') || lower.includes('kairouan')) {
    icon = '🕌';
    color = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
  } else if (lower.includes('coastal') || lower.includes('sea') || lower.includes('beach') || lower.includes('sentinel')) {
    icon = '🏖️';
    color = 'bg-teal-500/10 text-teal-500 border-teal-500/20';
  } else if (lower.includes('aqueduct') || lower.includes('temple') || lower.includes('zaghouan') || lower.includes('water')) {
    icon = '⛲';
    color = 'bg-sky-500/10 text-sky-500 border-sky-500/20';
  } else if (lower.includes('fragrance') || lower.includes('andalusian') || lower.includes('flower')) {
    icon = '🌸';
    color = 'bg-rose-500/10 text-rose-500 border-rose-500/20';
  }
  return { icon, color };
};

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

export default function Profile() {
  const { showToast } = useToast();
  const { userId } = useParams<{ userId?: string }>();
  const { user, authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [aiPlans, setAiPlans] = useState<any[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ fullName: '', bio: '', nationality: '', avatarUrl: '' });
  const [saving, setSaving] = useState(false);
  const [viewingPlan, setViewingPlan] = useState<any>(null);
  const [confirmDeletePlan, setConfirmDeletePlan] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [userPosts, setUserPosts] = useState<Post[]>([]);
  const [fetchingPosts, setFetchingPosts] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const isOwnProfile = !userId || userId === user?.id;

  useEffect(() => {
    if (authLoading) return;
    const targetUid = userId || user?.id;

    if (!targetUid) {
      navigate('/login');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        // Profile row (auto-created by DB trigger on signup)
        const { data: row, error } = await supabase.from('profiles').select('*').eq('id', targetUid).maybeSingle();
        if (error) throw error;
        if (cancelled) return;

        if (row) {
          setProfile({
            fullName: row.full_name,
            bio: row.bio,
            nationality: row.nationality || '',
            avatarUrl: row.avatar_url || '',
            visitedCities: row.visited_cities || [],
            achievements: row.achievements || []
          });
          if (!userId || userId === user?.id) {
            setEditData({
              fullName: row.full_name || '',
              bio: row.bio || '',
              nationality: row.nationality || '',
              avatarUrl: row.avatar_url || ''
            });
          }
        }

        // Own saved AI plans (RLS keeps them private anyway)
        if (!userId || userId === user?.id) {
          const { data: plans } = await supabase
            .from('ai_plans').select('*')
            .eq('user_id', targetUid)
            .order('created_at', { ascending: false });
          if (!cancelled) {
            setAiPlans((plans || []).map(p => ({
              id: p.id,
              title: p.title,
              content: p.content,
              date: p.created_at,
              type: p.travel_type
            })));
          }
        }

        // User posts
        const { data: postRows } = await supabase
          .from('posts').select(POST_SELECT)
          .eq('user_id', targetUid)
          .order('created_at', { ascending: false });
        if (!cancelled) {
          setUserPosts((postRows || []).map(mapPost));
          setFetchingPosts(false);
        }
      } catch (e: any) {
        console.error('Error fetching profile:', e.message || e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [navigate, userId, user, authLoading]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name: editData.fullName,
      bio: editData.bio,
      nationality: editData.nationality,
      avatar_url: editData.avatarUrl
    }).eq('id', user.id);
    setSaving(false);
    if (error) {
      console.error('Profile update error:', error.message);
      showToast('Update failed', error.message, 'info');
      return;
    }
    setProfile({ ...profile, ...editData });
    setIsEditing(false);
  };

  const handleToggleAchievement = async (achievementId: string) => {
    if (!user || !isOwnProfile) return;
    const isCompleted = (profile?.achievements || []).includes(achievementId);
    const updatedAchievements = isCompleted
      ? (profile.achievements || []).filter((id: string) => id !== achievementId)
      : [...(profile.achievements || []), achievementId];

    const { error } = await supabase.from('profiles').update({ achievements: updatedAchievements }).eq('id', user.id);
    if (error) {
      console.error('Achievement update error:', error.message);
      return;
    }
    setProfile({
      ...profile,
      achievements: updatedAchievements
    });
    if (!isCompleted) {
      // Find matching achievement info for descriptive toast, or fall back to ID
      const achInfo = ALL_ACHIEVEMENTS.find(a => a.id === achievementId);
      const title = achInfo ? achInfo.title : achievementId;
      const desc = achInfo ? achInfo.desc : "You've successfully completed this milestone on your profile!";
      showToast(title, desc, 'achievement');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const handleDeletePlan = async (planId: string) => {
    if (!user) return;
    setIsDeleting(true);
    const { error } = await supabase.from('ai_plans').delete().eq('id', planId).eq('user_id', user.id);
    setIsDeleting(false);
    if (error) {
      console.error('Plan delete error:', error.message);
      showToast('Delete failed', error.message, 'info');
      return;
    }
    setAiPlans(prev => prev.filter((p: any) => p.id !== planId));
    setViewingPlan(null);
    setConfirmDeletePlan(null);
  };

  const handleExportPDF = async () => {
    if (!document.getElementById('printable-trail-guide')) {
      showToast('Nothing to export', 'No printable itinerary found.', 'info');
      return;
    }
    const safeName = (viewingPlan?.title || 'Itinerary').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
    try {
      await exportElementToPdf('printable-trail-guide', `Tunisian_Odyssey_${safeName}.pdf`);
    } catch (err: any) {
      console.error('PDF generation error:', err);
      showToast('Export failed', 'Could not generate the PDF. Please try again.', 'info');
    }
  };

  const getCountryFlag = (nationality: string) => {
    if (!nationality) return '🌍';
    const country = COUNTRIES.find(c => c.value.toLowerCase() === nationality.toLowerCase());
    return country ? country.emoji : '🌍';
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !isOwnProfile) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast('Image too large', 'Please upload an image smaller than 2MB.', 'info');
      return;
    }

    setUploading(true);
    try {
      // Upload to storage and persist immediately, so it works outside the edit modal too
      const url = await uploadImage(file, user.id, 'avatar');
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
      if (error) throw error;
      setEditData(prev => ({ ...prev, avatarUrl: url }));
      setProfile((prev: any) => ({ ...prev, avatarUrl: url }));
      showToast('Photo updated', 'Your profile photo has been saved.', 'success');
    } catch (err: any) {
      console.error('Avatar upload error:', err.message || err);
      showToast('Upload failed', err.message || 'Could not upload your photo.', 'info');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-tunisian-red border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const customCompletedAchievements = (profile?.achievements || []).filter(
    (idOrTitle: string) => !ALL_ACHIEVEMENTS.some(ach => ach.id === idOrTitle)
  );

  return (
    <div className="min-h-screen bg-pearl-white dark:bg-neutral-900 pb-24">
      {/* Header Cover */}
      <div className="h-64 bg-deep-ink relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-tunisian-red/20 to-transparent" />
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />
      </div>

      <div className="max-w-6xl mx-auto px-4 -mt-32 relative z-10">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Info */}
          <div className="lg:w-1/3 space-y-6">
            <div className="glass-card p-8 text-center flex flex-col items-center">
              <div className="relative mb-6">
                <div className="relative group">
                  <img
                    src={profile?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.fullName || 'Nomad')}&background=EB2D3B&color=fff&size=150`}
                    className="w-32 h-32 rounded-3xl object-cover border-4 border-white shadow-2xl bg-sahara-sand/10"
                    alt="Profile"
                  />
                  {isOwnProfile && (
                    <>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute -bottom-2 -right-2 bg-tunisian-red text-white p-2 rounded-xl shadow-lg border-2 border-white hover:bg-deep-ink transition-all z-10"
                      >
                        {uploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                      </button>
                      <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept="image/*"
                        onChange={handleFileChange}
                      />
                    </>
                  )}
                </div>
              </div>
              <h1 className="text-2xl font-bold dark:text-pearl-white flex items-center gap-2">
                {profile?.fullName}
                <span className="text-xl" title={profile?.nationality}>
                  {profile?.nationality ? getCountryFlag(profile?.nationality) : ''}
                </span>
              </h1>
              <p className="text-tunisian-red font-bold text-[10px] uppercase tracking-[0.2em] mt-2 flex items-center gap-2">
                <span className="opacity-100">{profile?.nationality ? getCountryFlag(profile?.nationality) : '🌍'}</span> 
                {profile?.nationality || 'Global Citizen'}
              </p>
              <p className="text-deep-ink/50 dark:text-pearl-white/40 text-sm mt-4 leading-relaxed italic">
                "{profile?.bio}"
              </p>
              
              <div className="grid grid-cols-2 w-full gap-4 mt-8 pt-8 border-t border-deep-ink/5">
                <div className="text-center">
                  <div className="text-xl font-bold dark:text-pearl-white">{profile?.visitedCities?.length || 0}</div>
                  <div className="text-[10px] uppercase tracking-tighter text-deep-ink/30 dark:text-pearl-white/20">Visited</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold dark:text-pearl-white">{userPosts.length}</div>
                  <div className="text-[10px] uppercase tracking-tighter text-deep-ink/30 dark:text-pearl-white/20">Posts</div>
                </div>
              </div>

              <div className="flex flex-col w-full gap-3 mt-8">
                {isOwnProfile ? (
                  <>
                    <button 
                      onClick={() => setIsEditing(true)}
                      className="btn-primary w-full py-3"
                    >
                      Edit Profile
                    </button>
                    <button 
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-2 text-deep-ink/40 hover:text-tunisian-red transition-colors text-sm font-bold uppercase tracking-widest"
                    >
                      <LogOut size={16} /> Sign Out
                    </button>
                  </>
                ) : (
                  <Link
                    to="/community"
                    className="btn-primary w-full py-3 flex items-center justify-center gap-2"
                  >
                    <MessageSquare size={16} /> See Their Forum Posts
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Main Dashboard */}
          <div className="lg:w-2/3 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* AI Plans (Only if own profile) */}
              {isOwnProfile && (
                <div className="glass-card p-8">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold dark:text-pearl-white flex items-center gap-2">
                      <Navigation className="text-tunisian-red" size={20} /> AI Itineraries
                    </h3>
                    <span className="text-[10px] bg-tunisian-red/10 text-tunisian-red px-2 py-1 rounded-full font-bold">NEW</span>
                  </div>
                  <div className="space-y-4">
                    {aiPlans.length > 0 ? (
                      aiPlans.map((plan: any, i: number) => (
                        <div 
                          key={plan.id || i} 
                          onClick={() => setViewingPlan(plan)}
                          className="p-4 bg-pearl-white dark:bg-neutral-800 rounded-2xl border border-deep-ink/5 hover:border-tunisian-red/30 transition-all cursor-pointer group"
                        >
                          <div className="flex justify-between items-center">
                            <div className="flex flex-col">
                              <span className="font-bold text-sm tracking-tight">{plan.title}</span>
                              <span className="text-[10px] text-deep-ink/40 dark:text-pearl-white/20 uppercase font-bold tracking-widest">
                                {plan.type} • {new Date(plan.date).toLocaleDateString()}
                              </span>
                            </div>
                            <ArrowLeft className="rotate-180 text-deep-ink/20 group-hover:text-tunisian-red" size={14} />
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-12 text-deep-ink/30 dark:text-pearl-white/20">
                        <MapIcon size={32} className="mx-auto mb-2 opacity-20" />
                        <p className="text-xs">No AI plans saved yet.</p>
                        <Link to="/planner" className="text-tunisian-red text-[10px] font-bold mt-2 inline-block">Plan Now</Link>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Nomadic Trail Achievements */}
              <div className="glass-card p-8 col-span-1 md:col-span-2">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                  <div>
                    <h3 className="text-xl font-bold dark:text-pearl-white flex items-center gap-2">
                      <Star className="text-sahara-sand animate-pulse" size={22} fill="currentColor" /> 
                      Nomadic Trail Achievements
                    </h3>
                    <p className="text-xs text-deep-ink/40 dark:text-pearl-white/40 mt-1">
                      {isOwnProfile 
                        ? "Check off achievements as you complete them on your Tunisian travels to unlock badges."
                        : "Achievements and badges unlocked by this nomad on their Tunisian trails."}
                    </p>
                  </div>
                  <div className="bg-tunisian-red/10 text-tunisian-red px-4 py-2 rounded-2xl text-center border border-tunisian-red/10 shrink-0">
                    <span className="text-[10px] font-black uppercase tracking-widest block">Explorer Level</span>
                    <span className="text-lg font-black">{Math.round(((profile?.achievements || []).length / ALL_ACHIEVEMENTS.length) * 100)}%</span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="relative h-4 bg-pearl-white dark:bg-neutral-800 rounded-full overflow-hidden mb-6 shadow-inner border border-black/5 dark:border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(0, ((profile?.achievements || []).length / ALL_ACHIEVEMENTS.length) * 100))}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="absolute top-0 left-0 h-full bg-gradient-to-r from-sahara-sand via-tunisian-red to-tunisian-red" 
                  />
                </div>
                <div className="flex justify-between text-[9px] uppercase font-black tracking-widest text-deep-ink/40 dark:text-pearl-white/30 mb-8">
                  <span>Novice Nomad ({(profile?.achievements || []).length} / {ALL_ACHIEVEMENTS.length})</span>
                  <span>Sahara Legend</span>
                </div>

                {/* Achievements List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {ALL_ACHIEVEMENTS.map(ach => {
                    const isCompleted = (profile?.achievements || []).includes(ach.id);
                    return (
                      <div 
                        key={ach.id} 
                        className={`p-5 rounded-[2rem] border transition-all flex items-start gap-4 ${
                          isCompleted 
                            ? 'bg-white dark:bg-neutral-800 border-tunisian-red/20 shadow-md' 
                            : 'bg-pearl-white/40 dark:bg-neutral-900/40 border-black/5 dark:border-white/5 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {/* Checkbox Marker / Icon */}
                        <div className="flex items-center gap-3 w-full">
                          {isOwnProfile ? (
                            <button
                              onClick={() => handleToggleAchievement(ach.id)}
                              className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                                isCompleted 
                                  ? 'bg-tunisian-red border-tunisian-red text-white shadow-md hover:bg-tunisian-red/80' 
                                  : 'border-deep-ink/10 dark:border-white/10 hover:border-tunisian-red/50 bg-white dark:bg-neutral-800'
                              }`}
                              title={isCompleted ? "Mark as incomplete" : "Mark as completed!"}
                            >
                              {isCompleted ? <Check size={12} strokeWidth={3} /> : <div className="w-1.5 h-1.5 rounded-full bg-deep-ink/10 dark:bg-white/10" />}
                            </button>
                          ) : (
                            <div className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                              isCompleted 
                                ? 'bg-tunisian-red/10 border-tunisian-red/20 text-tunisian-red' 
                                : 'border-deep-ink/5 dark:border-white/5 bg-black/5'
                            }`}>
                              {isCompleted ? <Check size={12} strokeWidth={3} /> : <div className="w-1.5 h-1.5 rounded-full bg-black/5 dark:bg-white/5" />}
                            </div>
                          )}

                          {/* Badge Icon */}
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-inner border shrink-0 transition-transform ${
                            isCompleted 
                              ? ach.badgeColor 
                              : 'bg-black/5 dark:bg-white/5 border-transparent grayscale text-deep-ink/20 dark:text-white/20'
                          }`}>
                            {ach.icon}
                          </div>

                          {/* Text info */}
                          <div className="min-w-0 flex-1">
                            <h4 className={`font-bold text-xs truncate ${isCompleted ? 'text-deep-ink dark:text-white' : 'text-deep-ink/50 dark:text-pearl-white/40'}`}>
                              {ach.title}
                            </h4>
                            <p className="text-[10px] text-deep-ink/40 dark:text-pearl-white/30 leading-relaxed mt-1 line-clamp-2">
                              {ach.desc}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Custom Odyssey Achievements */}
                {customCompletedAchievements.length > 0 && (
                  <div className="mt-12 border-t border-black/5 dark:border-white/5 pt-8">
                    <h4 className="text-xs font-black uppercase tracking-widest text-deep-ink/40 dark:text-pearl-white/45 mb-6 flex items-center gap-2">
                      <Star className="text-sahara-sand animate-pulse" size={14} fill="currentColor" /> Unlocked Odyssey Badges ({customCompletedAchievements.length})
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {customCompletedAchievements.map((title: string) => {
                        const { icon, color } = getCustomAchievementDetails(title);
                        return (
                          <div 
                            key={title} 
                            className="p-5 rounded-[2rem] border bg-white dark:bg-neutral-800 border-tunisian-red/20 shadow-md flex items-start gap-4 transition-all hover:scale-[1.01]"
                          >
                            <div className="flex items-center gap-3 w-full">
                              {/* Badge Icon */}
                              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-inner border shrink-0 ${color}`}>
                                {icon}
                              </div>

                              {/* Text info */}
                              <div className="min-w-0 flex-1 text-left">
                                <span className="text-[8px] uppercase font-black tracking-widest text-tunisian-red block mb-1">Journey Milestone</span>
                                <h4 className="font-bold text-xs truncate text-deep-ink dark:text-white" title={title}>
                                  {title}
                                </h4>
                                <p className="text-[10px] text-deep-ink/40 dark:text-pearl-white/30 leading-relaxed mt-1">
                                  Earned during your custom AI-planned Tunisian expedition.
                                </p>
                              </div>
                              
                              {isOwnProfile && (
                                <button
                                  onClick={() => handleToggleAchievement(title)}
                                  className="w-6 h-6 rounded-full border border-tunisian-red/20 bg-tunisian-red/10 text-tunisian-red flex items-center justify-center transition-all shrink-0 cursor-pointer hover:bg-tunisian-red hover:text-white ml-2"
                                  title="Mark as incomplete / Remove badge"
                                >
                                  <Check size={12} strokeWidth={3} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Forum Highlights */}
              <div className="glass-card p-8 col-span-1 md:col-span-2">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold dark:text-pearl-white flex items-center gap-2">
                    <MessageSquare className="text-blue-500" size={20} /> Community Contributions
                  </h3>
                  <Link to="/community" className="text-[10px] font-black uppercase tracking-widest text-tunisian-red hover:underline">View All</Link>
                </div>
                
                <div className="space-y-4">
                  {fetchingPosts ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="animate-spin text-tunisian-red" size={24} />
                    </div>
                  ) : userPosts.length > 0 ? (
                    userPosts.slice(0, 3).map((post) => (
                      <Link 
                        to="/community" 
                        state={{ filter: post.cityId }}
                        key={post.id} 
                        className="flex flex-col p-5 bg-pearl-white dark:bg-neutral-800 rounded-2xl border border-deep-ink/5 hover:border-tunisian-red/30 transition-all group"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-tunisian-red">{post.cityName}</span>
                            <span className="text-xs" title={profile?.nationality}>{getCountryFlag(profile?.nationality)}</span>
                          </div>
                          <span className="text-[9px] text-deep-ink/30 dark:text-pearl-white/20 font-bold">
                            {post.createdAt?.toLocaleDateString() || 'Just now'}
                          </span>
                        </div>
                        <h4 className="font-bold text-sm mb-2 group-hover:text-tunisian-red transition-colors">{post.title}</h4>
                        <p className="text-[11px] text-deep-ink/40 dark:text-pearl-white/40 line-clamp-2 leading-relaxed">
                          {post.content}
                        </p>
                        <div className="flex items-center gap-4 mt-4">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-deep-ink/20">
                            <Heart size={12} className={post.likes > 0 ? "fill-red-500 text-red-500" : ""} /> {post.likes || 0}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-deep-ink/20">
                            <MessageSquare size={12} /> {post.comments || 0}
                          </div>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-center py-12 text-deep-ink/30 dark:text-pearl-white/20 bg-pearl-white/50 dark:bg-neutral-800/50 rounded-3xl border border-dashed border-deep-ink/10">
                      <MessageSquare size={32} className="mx-auto mb-2 opacity-20" />
                      <p className="text-xs">You haven't shared any moments yet.</p>
                      <Link to="/community" className="text-tunisian-red text-[10px] font-bold mt-2 inline-block">Join the Forum</Link>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Recommendations & Places */}
            <div className="glass-card p-10">
               <h3 className="text-2xl font-bold dark:text-pearl-white mb-8 italic">My Footprints</h3>
               <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {profile?.visitedCities?.length > 0 ? (
                    profile.visitedCities.map((cityId: string) => {
                      const city = cities.find(c => c.id === cityId);
                      return (
                        <Link to={`/guide/${cityId}`} key={cityId} className="relative aspect-square rounded-3xl overflow-hidden group block">
                          <img 
                            src={city?.image} 
                            className="w-full h-full object-cover transition-transform group-hover:scale-110" 
                            alt={city?.name}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                          <div className="absolute bottom-4 left-4">
                            <span className="text-white font-bold text-sm uppercase tracking-widest">{city?.name}</span>
                          </div>
                        </Link>
                      );
                    })
                  ) : (
                    <div className="col-span-full text-center py-24 border-2 border-dashed border-deep-ink/10 dark:border-white/10 rounded-[3rem]">
                       <p className="text-deep-ink/20 dark:text-pearl-white/20 font-serif text-xl">Upload your first city memory...</p>
                       <Link to="/guide" className="mt-4 text-tunisian-red font-bold text-xs uppercase tracking-widest inline-block">Explore Cities</Link>
                    </div>
                  )}
               </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {isEditing && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 1 }} 
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-black/60 backdrop-blur-md" 
               onClick={() => setIsEditing(false)} 
            />
            <motion.div 
               initial={{ scale: 0.9, opacity: 0 }}
               animate={{ scale: 1, opacity: 1 }}
               exit={{ scale: 0.9, opacity: 0 }}
               className="bg-white dark:bg-neutral-800 w-full max-w-lg rounded-[2.5rem] shadow-3xl relative z-10 overflow-hidden"
            >
               <div className="p-8 sm:p-12">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-3xl font-serif italic dark:text-white">Profile Settings</h2>
                    <button onClick={() => setIsEditing(false)} className="p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-all">
                       <X className="dark:text-white" />
                    </button>
                  </div>
                  <form onSubmit={handleUpdateProfile} className="space-y-6">
                    <div className="space-y-2">
                       <label className="text-[10px] uppercase font-bold tracking-widest text-tunisian-red ml-2">Display Picture</label>
                       <div className="flex items-center gap-6">
                         <img 
                           src={editData.avatarUrl || 'https://via.placeholder.com/150'} 
                           className="w-20 h-20 rounded-2xl object-cover border-2 border-black/5"
                           alt="Preview"
                         />
                         <button 
                           type="button"
                           onClick={() => fileInputRef.current?.click()}
                           className="bg-tunisian-red text-white px-6 py-3 rounded-xl font-bold text-[10px] uppercase tracking-widest shadow-lg hover:bg-deep-ink transition-all"
                         >
                           {uploading ? 'Processing...' : 'Change Photo'}
                         </button>
                       </div>
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] uppercase font-bold tracking-widest text-tunisian-red ml-2">Full Name</label>
                       <input 
                         type="text" 
                         className="w-full bg-black/5 dark:bg-white/5 border-none rounded-2xl py-4 px-6 focus:ring-2 focus:ring-tunisian-red dark:text-white"
                         value={editData.fullName}
                         onChange={e => setEditData({...editData, fullName: e.target.value})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] uppercase font-bold tracking-widest text-tunisian-red ml-2">Bio</label>
                       <textarea 
                         rows={3}
                         className="w-full bg-black/5 dark:bg-white/5 border-none rounded-2xl py-4 px-6 focus:ring-2 focus:ring-tunisian-red dark:text-white"
                         value={editData.bio}
                         onChange={e => setEditData({...editData, bio: e.target.value})}
                       />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] uppercase font-bold tracking-widest text-tunisian-red ml-2">Nationality</label>
                       <Select
                         options={COUNTRIES}
                         defaultValue={COUNTRIES.find(c => c.value === editData.nationality)}
                         onChange={(opt: any) => setEditData({...editData, nationality: opt.value})}
                         formatOptionLabel={(option: any) => (
                           <div className="flex items-center gap-3">
                             <span className="text-xl leading-none">{option.emoji}</span>
                             <span className="text-sm font-medium dark:text-neutral-300">{option.label}</span>
                           </div>
                         )}
                         className="react-select-container"
                         classNamePrefix="react-select"
                         styles={{
                           control: (base) => ({
                             ...base,
                             backgroundColor: 'rgba(0,0,0,0.05)',
                             borderRadius: '1rem',
                             padding: '0.5rem',
                             border: 'none',
                             boxShadow: 'none'
                           }),
                           singleValue: (base) => ({
                             ...base,
                             color: 'inherit'
                           }),
                           menu: (base) => ({
                             ...base,
                             backgroundColor: '#fff',
                             borderRadius: '1rem',
                             zIndex: 50
                           })
                         }}
                       />
                    </div>
                    <button 
                      disabled={saving}
                      className="w-full btn-primary py-5 text-sm tracking-widest font-bold flex items-center justify-center gap-3"
                    >
                      {saving ? <Loader2 className="animate-spin text-white" /> : <Check className="text-white" />}
                      {saving ? 'UPDATING...' : 'SAVE CHANGES'}
                    </button>
                  </form>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Itinerary View Modal */}
      <AnimatePresence>
        {viewingPlan && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 1 }} 
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-black/60 backdrop-blur-md" 
               onClick={() => setViewingPlan(null)} 
            />
            <motion.div
               initial={{ scale: 0.95, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.95, opacity: 0, y: 20 }}
               transition={{ type: 'spring', damping: 26, stiffness: 260 }}
               className="bg-white dark:bg-neutral-800 w-full max-w-3xl max-h-[88vh] rounded-[2.5rem] shadow-3xl relative z-10 flex flex-col overflow-hidden border border-black/5 dark:border-white/10"
            >
               {/* Sticky header — stays visible while the itinerary scrolls */}
               <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-6 sm:px-10 py-5 bg-white/85 dark:bg-neutral-800/85 backdrop-blur-xl border-b border-black/5 dark:border-white/10">
                 <div className="min-w-0">
                   <div className="flex items-center gap-2 text-tunisian-red mb-1">
                     <Calendar size={13} />
                     <span className="text-[10px] font-bold uppercase tracking-widest">{new Date(viewingPlan.date).toLocaleDateString()}</span>
                   </div>
                   <h2 className="text-2xl sm:text-3xl font-serif italic dark:text-white truncate">{viewingPlan.title}</h2>
                 </div>
                 <div className="flex items-center gap-2 shrink-0">
                   <button
                    onClick={handleExportPDF}
                    title="Export as PDF"
                    className="flex items-center gap-2 text-white bg-tunisian-red hover:bg-muted-red px-4 py-2.5 rounded-xl transition-all font-bold text-[10px] uppercase tracking-widest shadow-lg shadow-tunisian-red/20"
                   >
                     <Download size={14} /> <span className="hidden sm:inline">PDF</span>
                   </button>
                   <button
                    onClick={() => setConfirmDeletePlan(viewingPlan.id)}
                    title="Delete plan"
                    className="p-2.5 text-red-500 hover:text-white hover:bg-red-500 rounded-xl transition-all border border-red-500/20"
                   >
                     <Trash2 size={14} />
                   </button>
                   <button
                    onClick={() => setViewingPlan(null)}
                    title="Close"
                    className="p-2.5 text-deep-ink/50 dark:text-white/50 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-all"
                   >
                     <X size={16} />
                   </button>
                 </div>
               </div>

               {/* Scrollable body (no visible scrollbar) */}
               <div className="overflow-y-auto no-scrollbar px-6 sm:px-10 py-8">

               {(() => {
                 let markers = [];
                 let logistics = [];
                 let content = "";
                 
                 const rawContent = viewingPlan.content || "";
                 if (rawContent.trim().startsWith('{')) {
                   try {
                     const parsed = JSON.parse(rawContent);
                     content = parsed.itinerary || "";
                     markers = parsed.markers || [];
                     logistics = parsed.logistics || [];
                   } catch (e) {
                     content = rawContent;
                   }
                 } else {
                   // Legacy parsing
                   const markerMatch = rawContent.match(/---MAP_DATA_START---([\s\S]*?)---MAP_DATA_END---/);
                   if (markerMatch && markerMatch[1]) {
                     try {
                       let cleanedJson = markerMatch[1].trim();
                       if (cleanedJson.startsWith('```')) {
                         cleanedJson = cleanedJson.replace(/^```[a-z]*\n/i, '').replace(/\n```$/m, '').trim();
                       }
                       const parsed = JSON.parse(cleanedJson);
                       markers = parsed.markers || [];
                       logistics = parsed.logistics || [];
                     } catch (e) {}
                   }
                   content = rawContent.replace(/---MAP_DATA_START---[\s\S]*?---MAP_DATA_END---/, '').trim();
                 }

                 // Parse daily itinerary blocks for print view
                 const blocks = content.split(/(?:##?#?\s*|(?:\*\*|\b))Day\s+(\d+)\s*(?::|\*\*|-|\b)/i);
                 const dayData = [];
                 for (let i = 1; i < blocks.length; i += 2) {
                   const dayNum = blocks[i];
                   const dayContent = blocks[i+1]?.trim();
                   if (dayContent) {
                     dayData.push({ dayNum: parseInt(dayNum), content: dayContent });
                   }
                 }
                 const arrivalDay = dayData.find(d => d.dayNum === 0);
                 const trailDays = dayData.filter(d => d.dayNum > 0);
                 const getFallbackAchievements = () => {
                   const list = [];
                   const titleText = viewingPlan?.title || '';
                   const citiesStr = titleText.replace(/Trip to\s+/i, '').toLowerCase();
                   
                   if (citiesStr.includes('tunis') || citiesStr.includes('sidi bou said') || citiesStr.includes('carthage')) {
                     list.push({
                       title: 'The Holy Medina Navigator',
                       location: 'Tunis Medina',
                       type: 'checkpoint'
                     });
                   }
                   if (citiesStr.includes('nabeul') || citiesStr.includes('hammamet')) {
                     list.push({
                       title: 'The Cap Bon Clay Artisan',
                       location: 'Cap Bon',
                       type: 'checkpoint'
                     });
                   }
                   if (citiesStr.includes('bulla regia') || citiesStr.includes('jendouba') || citiesStr.includes('tabarka')) {
                     list.push({
                       title: 'The Roman Underground Chronicler',
                       location: 'Bulla Regia Ruins',
                       type: 'checkpoint'
                     });
                   }
                   if (citiesStr.includes('douz') || citiesStr.includes('tozeur') || citiesStr.includes('desert') || citiesStr.includes('djerid') || citiesStr.includes('nefta')) {
                     list.push({
                       title: 'The Sahara Dune Walker',
                       location: 'Douz Desert',
                       type: 'camping'
                     });
                   }
                   if (citiesStr.includes('el jem') || citiesStr.includes('mahdia') || citiesStr.includes('sousse') || citiesStr.includes('monastir')) {
                     list.push({
                       title: 'The Amphitheatre Centurion',
                       location: 'El Jem Amphitheatre',
                       type: 'checkpoint'
                     });
                   }
                   if (citiesStr.includes('tataouine') || citiesStr.includes('matmata') || citiesStr.includes('medenine') || citiesStr.includes('chenini')) {
                     list.push({
                       title: 'The Star Wars Pioneer',
                       location: 'Matmata / Tataouine',
                       type: 'checkpoint'
                     });
                   }
                   
                   if (list.length === 0) {
                     list.push({
                       title: 'Tunisian Trailblazer',
                       location: 'Tunisia',
                       type: 'checkpoint'
                     });
                     list.push({
                       title: 'Nomadic Explorer',
                       location: 'Tunisia',
                       type: 'checkpoint'
                     });
                   }
                   return list;
                 };

                 const parsedAchievements = markers
                   .filter((m: any) => m.achievement)
                   .map((m: any) => ({
                     title: m.achievement as string,
                     location: m.name,
                     type: m.type
                   }));

                 const tripAchievements = parsedAchievements.length > 0 
                   ? parsedAchievements 
                   : (dayData.length > 0 ? getFallbackAchievements() : []);

                 const dummyAchievements = markers
                   .filter((m: any) => m.achievement)
                   .map((m: any) => ({
                     title: m.achievement as string,
                     location: m.name,
                     type: m.type
                   }));

                 const googleMapsUrl = markers.length > 0 
                   ? `https://www.google.com/maps/dir/${markers.map((m: any) => encodeURIComponent(m.name)).join('/')}`
                   : null;

                 return (
                     <>
                      <div className="space-y-12 no-print">
                     {markers.length > 0 && (
                       <div className="space-y-4">
                         <div className="h-64 md:h-96 w-full rounded-[2.5rem] overflow-hidden bg-pearl-white dark:bg-neutral-900 shadow-2xl relative border border-black/5 group flex items-center justify-center">
                           <div className="absolute inset-0 bg-[url('https://www.google.com/maps/vt/pb=!1m4!1m3!1i12!2i2365!3i1560!2m3!1e0!2sm!3i667087955!3m8!2sen!3stn!5e1105!12m4!1e68!2m2!1sset!2sRoadmap!4e0!5m1!1f2!16m1!1e1!17m1!1e3!20m2!1e3!2e1!31m1!1e29!34h1!35m2!1e5!1e2&authuser=0')] opacity-20 grayscale group-hover:grayscale-0 group-hover:opacity-40 transition-all duration-1000" />
                           
                           <div className="relative z-10 text-center px-6">
                              <div className="w-16 h-16 bg-white dark:bg-neutral-800 rounded-full flex items-center justify-center mx-auto mb-4 shadow-xl">
                                 <MapIcon size={24} className="text-blue-600" />
                              </div>
                              <h4 className="text-2xl font-serif italic mb-2 dark:text-white">Active Roadmap</h4>
                              <p className="text-[9px] text-deep-ink/60 dark:text-white/60 mb-6 uppercase tracking-widest font-black leading-loose">
                                We've calculated this route using live Google Maps data for accurate travel times.
                              </p>
                              
                              <a 
                                 href={googleMapsUrl || '#'} 
                                 target="_blank" 
                                 rel="noreferrer"
                                 className="inline-flex items-center gap-3 bg-blue-600 text-white px-8 py-4 rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest shadow-xl hover:scale-105 transition-all"
                              >
                                 <Navigation size={14} />
                                 Launch Full Route
                              </a>
                           </div>
                         </div>
                         
                         {/* Trail Pins */}
                         <div className="flex flex-wrap gap-2">
                           {markers.map((marker: any, idx: number) => (
                             <a 
                               key={idx}
                               href={`https://www.google.com/maps/search/?api=1&query=${marker.lat},${marker.lng}`}
                               target="_blank"
                               rel="noreferrer"
                               className="bg-black/5 dark:bg-white/5 border border-transparent hover:border-tunisian-red px-3 py-2 rounded-xl flex items-center gap-2 transition-all group"
                             >
                               <div className={`w-1.5 h-1.5 rounded-full ${
                                 marker.type === 'airport' ? 'bg-blue-500' : 
                                 marker.type === 'port' ? 'bg-teal-500' :
                                 marker.type === 'station' ? 'bg-sahara-sand' : 
                                 marker.type === 'checkpoint' ? 'bg-purple-500' :
                                 marker.type === 'pitstop' ? 'bg-orange-500' :
                                 marker.type === 'camping' ? 'bg-green-500' :
                                 'bg-tunisian-red'}`} />
                               <span className="text-[9px] font-bold dark:text-white">{marker.name}</span>
                               <ExternalLink size={8} className="opacity-0 group-hover:opacity-100" />
                             </a>
                           ))}
                         </div>
                       </div>
                     )}

                     {logistics.length > 0 && (
                        <div className="bg-sahara-sand/10 border border-sahara-sand/20 rounded-[3rem] p-8 md:p-12 space-y-8">
                          <div className="flex items-center gap-4 text-sahara-sand">
                             <Navigation size={28} />
                             <h3 className="text-3xl font-serif italic">Logistics & Transport</h3>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {logistics.map((log: any, i: number) => (
                              <div key={i} className="bg-white dark:bg-neutral-800 p-6 rounded-2xl shadow-sm border border-black/5">
                                <div className="flex justify-between items-start mb-3">
                                   <span className="text-[10px] font-black uppercase tracking-widest text-tunisian-red">{log.mode}</span>
                                   <span className="text-[9px] font-bold opacity-30">Step {i + 1}</span>
                                </div>
                                <h4 className="font-bold text-lg mb-1 dark:text-white">{log.route}</h4>
                                <p className="text-[10px] font-medium text-deep-ink/60 dark:text-white/60 mb-2">Station: {log.station}</p>
                                <div className="p-3 bg-black/5 dark:bg-white/5 rounded-xl">
                                   <p className="text-[10px] italic leading-relaxed text-deep-ink/40 dark:text-white/40">"{log.tip}"</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                     )}

                     <div className="bg-white dark:bg-neutral-900/50 p-8 md:p-12 rounded-[3.5rem] border border-black/5 dark:border-white/5 shadow-sm">
                       <div className="w-full text-left min-w-0">
                         <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(content, viewingPlan.type)}</ReactMarkdown>
                       </div>

                      </div>
                      </div>

                     </>
                     );
               })()}
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {confirmDeletePlan && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
               initial={{ opacity: 0 }} 
               animate={{ opacity: 1 }} 
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-black/60 backdrop-blur-md" 
               onClick={() => !isDeleting && setConfirmDeletePlan(null)} 
            />
            <motion.div 
               initial={{ scale: 0.9, opacity: 0 }}
               animate={{ scale: 1, opacity: 1 }}
               exit={{ scale: 0.9, opacity: 0 }}
               className="bg-white dark:bg-neutral-800 w-full max-w-sm rounded-[2.5rem] shadow-3xl relative z-10 p-10 text-center"
            >
               <div className="bg-red-500/10 text-red-500 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
                 <AlertTriangle size={32} />
               </div>
               <h3 className="text-2xl font-serif italic mb-4">Are you sure?</h3>
               <p className="text-xs text-deep-ink/40 dark:text-pearl-white/40 uppercase font-bold tracking-widest mb-8 leading-relaxed">This will permanently remove your itinerary from our archives.</p>
               
               <div className="flex flex-col gap-3">
                 <button 
                  disabled={isDeleting}
                  onClick={() => handleDeletePlan(confirmDeletePlan)}
                  className="w-full bg-red-500 text-white py-4 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-red-600 transition-colors flex items-center justify-center gap-2 shadow-xl shadow-red-500/20"
                 >
                   {isDeleting ? <Loader2 className="animate-spin" size={14} /> : <Trash2 size={14} />}
                   {isDeleting ? 'Deleting...' : 'Confirm Deletion'}
                 </button>
                 <button 
                  disabled={isDeleting}
                  onClick={() => setConfirmDeletePlan(null)}
                  className="w-full py-4 text-deep-ink/40 dark:text-pearl-white/40 font-bold text-xs uppercase tracking-widest"
                 >
                   Cancel
                 </button>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {viewingPlan && (() => {
        let markers = [];
        let logistics = [];
        let content = "";
        
        const rawContent = viewingPlan.content || "";
        if (rawContent.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(rawContent);
            content = parsed.itinerary || "";
            markers = parsed.markers || [];
            logistics = parsed.logistics || [];
          } catch (e) {
            content = rawContent;
          }
        } else {
          // Legacy parsing
          const markerMatch = rawContent.match(/---MAP_DATA_START---([\s\S]*?)---MAP_DATA_END---/);
          if (markerMatch && markerMatch[1]) {
            try {
              let cleanedJson = markerMatch[1].trim();
              if (cleanedJson.startsWith('```')) {
                cleanedJson = cleanedJson.replace(/^```[a-z]*\n/i, '').replace(/\n```$/m, '').trim();
              }
              const parsed = JSON.parse(cleanedJson);
              markers = parsed.markers || [];
              logistics = parsed.logistics || [];
            } catch (e) {}
          }
          content = rawContent.replace(/---MAP_DATA_START---[\s\S]*?---MAP_DATA_END---/, '').trim();
        }

        const blocks = content.split(/(?:##?#?\s*|(?:\*\*|\b))Day\s+(\d+)\s*(?::|\*\*|-|\b)/i);
        const dayData = [];
        for (let i = 1; i < blocks.length; i += 2) {
          const dayNum = blocks[i];
          const dayContent = blocks[i+1]?.trim();
          if (dayContent) {
            dayData.push({ dayNum: parseInt(dayNum), content: dayContent });
          }
        }
        const arrivalDay = dayData.find(d => d.dayNum === 0);
        const trailDays = dayData.filter(d => d.dayNum > 0);

        const getFallbackAchievements = () => {
          const list = [];
          const titleText = viewingPlan?.title || '';
          const citiesStr = titleText.replace(/Trip to\s+/i, '').toLowerCase();
          
          if (citiesStr.includes('tunis') || citiesStr.includes('sidi bou said') || citiesStr.includes('carthage')) {
            list.push({
              title: 'The Holy Medina Navigator',
              location: 'Tunis Medina',
              type: 'checkpoint'
            });
          }
          if (citiesStr.includes('nabeul') || citiesStr.includes('hammamet')) {
            list.push({
              title: 'The Cap Bon Clay Artisan',
              location: 'Cap Bon',
              type: 'checkpoint'
            });
          }
          if (citiesStr.includes('bulla regia') || citiesStr.includes('jendouba') || citiesStr.includes('tabarka')) {
            list.push({
              title: 'The Roman Underground Chronicler',
              location: 'Bulla Regia Ruins',
              type: 'checkpoint'
            });
          }
          if (citiesStr.includes('douz') || citiesStr.includes('tozeur') || citiesStr.includes('desert') || citiesStr.includes('djerid') || citiesStr.includes('nefta')) {
            list.push({
              title: 'The Sahara Dune Walker',
              location: 'Douz Desert',
              type: 'camping'
            });
          }
          if (citiesStr.includes('el jem') || citiesStr.includes('mahdia') || citiesStr.includes('sousse') || citiesStr.includes('monastir')) {
            list.push({
              title: 'The Amphitheatre Centurion',
              location: 'El Jem Amphitheatre',
              type: 'checkpoint'
            });
          }
          if (citiesStr.includes('tataouine') || citiesStr.includes('matmata') || citiesStr.includes('medenine') || citiesStr.includes('chenini')) {
            list.push({
              title: 'The Star Wars Pioneer',
              location: 'Matmata / Tataouine',
              type: 'checkpoint'
            });
          }
          
          if (list.length === 0) {
            list.push({
              title: 'Tunisian Trailblazer',
              location: 'Tunisia',
              type: 'checkpoint'
            });
            list.push({
              title: 'Nomadic Explorer',
              location: 'Tunisia',
              type: 'checkpoint'
            });
          }
          return list;
        };

        const parsedAchievements = markers
          .filter((m: any) => m.achievement)
          .map((m: any) => ({
            title: m.achievement as string,
            location: m.name,
            type: m.type
          }));

        const tripAchievements = parsedAchievements.length > 0 
          ? parsedAchievements 
          : (dayData.length > 0 ? getFallbackAchievements() : []);

        return createPortal(
          <div id="printable-trail-guide" className="hidden print:block p-8 bg-white text-black font-sans leading-relaxed max-w-4xl mx-auto">
            {/* Print specific style overrides */}
            <style dangerouslySetInnerHTML={{ __html: `
              @media print {
                body {
                  background: white !important;
                  color: black !important;
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif !important;
                }
                /* Hide the standard root element completely */
                #root {
                  display: none !important;
                }
                /* Explicitly show the portal-rendered container */
                #printable-trail-guide {
                  display: block !important;
                  position: relative !important;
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
                <span><strong>Itinerary:</strong> {viewingPlan.title}</span>
                <span>•</span>
                <span><strong>Saved On:</strong> {new Date(viewingPlan.date).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Day 0: Arrival Hub */}
            {arrivalDay && (
              <div className="mb-8 border-b border-gray-200 pb-6 print-break-avoid">
                <h2 className="text-xl font-bold uppercase tracking-wide border-b-2 border-black pb-1 mb-3">Day 0: Landing & Preparation</h2>
                <div className="text-sm text-gray-800 space-y-2">
                  <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(arrivalDay.content, viewingPlan.type)}</ReactMarkdown>
                </div>
              </div>
            )}

            {/* Daily Itinerary */}
            <div className="space-y-8">
              <h2 className="text-2xl font-bold uppercase tracking-widest border-b-2 border-black pb-1 mb-4">Daily Trail Itinerary</h2>
              {trailDays.map((day: any) => (
                <div key={day.dayNum} className="print-break-avoid border-b border-gray-200 pb-6">
                  <h3 className="text-lg font-bold text-black border-l-4 border-black pl-3 mb-3">
                    DAY 0{day.dayNum}
                  </h3>
                  <div className="text-sm text-gray-800 space-y-2">
                    <ReactMarkdown components={customMarkdownComponents}>{formatPlannerMarkdown(day.content, viewingPlan.type)}</ReactMarkdown>
                  </div>
                </div>
              ))}
            </div>

            {/* Logistics & Transport */}
            {logistics.length > 0 && (
              <div className="mt-12 print-break-avoid">
                <h2 className="text-xl font-bold uppercase tracking-widest border-b-2 border-black pb-1 mb-4">Logistics & Transport Guide</h2>
                <div className="grid grid-cols-1 gap-4">
                  {logistics.map((log: any, i: number) => (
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
                  {tripAchievements.map((ach: any, idx: number) => {
                    const isCompleted = (profile?.achievements || []).includes(ach.title);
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
          </div>,
          document.body
        );
      })()}
    </div>
  );
}
