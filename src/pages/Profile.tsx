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
  ExternalLink
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, getDoc, updateDoc, setDoc, arrayRemove, collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { cities } from '../data/cities';
import ReactMarkdown from 'react-markdown';
import Select from 'react-select';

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

export default function Profile() {
  const { userId } = useParams<{ userId?: string }>();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ fullName: '', bio: '', nationality: '', avatarUrl: '' });
  const [saving, setSaving] = useState(false);
  const [viewingPlan, setViewingPlan] = useState<any>(null);
  const [confirmDeletePlan, setConfirmDeletePlan] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [userPosts, setUserPosts] = useState<any[]>([]);
  const [fetchingPosts, setFetchingPosts] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const isOwnProfile = !userId || userId === auth.currentUser?.uid;

  useEffect(() => {
    const fetchProfile = async () => {
      const targetUid = userId || auth.currentUser?.uid;
      
      if (!targetUid) {
        if (!auth.currentUser) navigate('/login');
        return;
      }

      try {
        const docRef = doc(db, 'users', targetUid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile(data);
          if (isOwnProfile) {
            setEditData({
              fullName: data.fullName || '',
              bio: data.bio || '',
              nationality: data.nationality || '',
              avatarUrl: data.avatarUrl || data.photoUrl || ''
            });
          }
        } else if (isOwnProfile && auth.currentUser) {
          // Initialize empty profile if first time and it's own profile
          const initialProfile = {
            fullName: auth.currentUser.displayName || 'Anonymous Nomad',
            bio: 'Avid traveler exploring the depths of Tunisia.',
            nationality: 'Global Citizen',
            avatarUrl: auth.currentUser.photoURL || '',
            visitedCities: [],
            recommendations: [],
            aiPlans: []
          };
          try {
            await setDoc(docRef, initialProfile);
            setProfile(initialProfile);
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}`);
          }
        }

        // Fetch User Posts
        const postsQuery = query(
          collection(db, 'posts'),
          where('userId', '==', targetUid),
          orderBy('createdAt', 'desc')
        );

        const unsubscribePosts = onSnapshot(postsQuery, (snapshot) => {
          const posts = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          setUserPosts(posts);
          setFetchingPosts(false);
        }, (error) => {
          console.error("Error fetching user posts:", error);
          setFetchingPosts(false);
        });

        return () => unsubscribePosts();

      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${targetUid}`);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate, userId, isOwnProfile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    
    setSaving(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, editData);
      setProfile({ ...profile, ...editData });
      setIsEditing(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  const handleDeletePlan = async (planId: string) => {
    if (!auth.currentUser) return;
    setIsDeleting(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const planToDelete = profile.aiPlans.find((p: any) => p.id === planId);
      if (planToDelete) {
        await updateDoc(userRef, {
          aiPlans: arrayRemove(planToDelete)
        });
        setProfile({
          ...profile,
          aiPlans: profile.aiPlans.filter((p: any) => p.id !== planId)
        });
        setViewingPlan(null);
        setConfirmDeletePlan(null);
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const getCountryFlag = (nationality: string) => {
    if (!nationality) return '🌍';
    const country = COUNTRIES.find(c => c.value.toLowerCase() === nationality.toLowerCase());
    return country ? country.emoji : '🌍';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert("Please upload an image smaller than 2MB");
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setEditData(prev => ({ ...prev, avatarUrl: base64String }));
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-tunisian-red border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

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
                    src={profile?.avatarUrl || profile?.photoUrl || 'https://via.placeholder.com/150'} 
                    className="w-32 h-32 rounded-3xl object-cover border-4 border-white shadow-2xl bg-sahara-sand/10"
                    alt="Profile"
                  />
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
                  <div className="text-xl font-bold dark:text-pearl-white">{profile?.recommendations?.length || 0}</div>
                  <div className="text-[10px] uppercase tracking-tighter text-deep-ink/30 dark:text-pearl-white/20">Recs</div>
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
                  <button className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                    <MessageSquare size={16} /> Message Nomad
                  </button>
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
                    {profile?.aiPlans?.length > 0 ? (
                      profile.aiPlans.map((plan: any, i: number) => (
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

              {/* Badges/Experience */}
              <div className={`glass-card p-8 ${!isOwnProfile ? 'md:col-span-2' : ''}`}>
                <h3 className="text-xl font-bold dark:text-pearl-white flex items-center gap-2 mb-6">
                  <Star className="text-sahara-sand" size={20} fill="currentColor" /> Explorer Level
                </h3>
                <div className="relative h-4 bg-pearl-white dark:bg-neutral-800 rounded-full overflow-hidden mb-4 shadow-inner">
                  <div className="absolute top-0 left-0 h-full w-[40%] bg-tunisian-red transition-all" />
                </div>
                <div className="flex justify-between text-[10px] uppercase font-bold tracking-widest text-deep-ink/40">
                  <span>Novice Nomad</span>
                  <span>Sahara Master</span>
                </div>
                <div className="mt-8 grid grid-cols-4 gap-4">
                   {[1, 2, 3, 4].map(idx => (
                     <div key={idx} className={`aspect-square rounded-2xl flex items-center justify-center ${idx < 3 ? 'bg-tunisian-red/10 text-tunisian-red' : 'bg-pearl-white dark:bg-neutral-800 text-deep-ink/10'}`}>
                        <CheckCircle size={20} />
                     </div>
                   ))}
                </div>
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
                            {post.createdAt?.toDate ? post.createdAt.toDate().toLocaleDateString() : 'Just now'}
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
                       <Link to="/explore" className="mt-4 text-tunisian-red font-bold text-xs uppercase tracking-widest inline-block">Explore Cities</Link>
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
               initial={{ scale: 0.9, opacity: 0 }}
               animate={{ scale: 1, opacity: 1 }}
               exit={{ scale: 0.9, opacity: 0 }}
               className="bg-white dark:bg-neutral-800 w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-[3rem] shadow-3xl relative z-10 p-8 sm:p-16"
            >
               <button onClick={() => setViewingPlan(null)} className="absolute top-8 right-8 p-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-all">
                  <X className="dark:text-white" />
               </button>
               <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                 <div>
                   <div className="flex items-center gap-3 text-tunisian-red mb-3">
                     <Calendar size={18} />
                     <span className="text-xs font-bold uppercase tracking-widest">{new Date(viewingPlan.date).toLocaleDateString()}</span>
                   </div>
                   <h2 className="text-4xl font-serif italic dark:text-white">{viewingPlan.title}</h2>
                 </div>
                 <button 
                  onClick={() => setConfirmDeletePlan(viewingPlan.id)}
                  className="flex items-center gap-2 text-red-500 hover:text-white hover:bg-red-500 px-4 py-2 rounded-xl transition-all font-bold text-[10px] uppercase tracking-widest border border-red-500/20"
                 >
                   <Trash2 size={14} /> Delete Plan
                 </button>
               </div>

               {(() => {
                 const markerMatch = viewingPlan.content.match(/---MAP_DATA_START---([\s\S]*?)---MAP_DATA_END---/);
                 let markers = [];
                 let logistics = [];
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
                 const content = viewingPlan.content.replace(/---MAP_DATA_START---[\s\S]*?---MAP_DATA_END---/, '').trim();

                 const googleMapsUrl = markers.length > 0 
                   ? `https://www.google.com/maps/dir/${markers.map((m: any) => encodeURIComponent(m.name)).join('/')}`
                   : null;

                 return (
                   <div className="space-y-12">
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
                       <div className="prose prose-lg prose-stone dark:prose-invert max-w-none text-deep-ink/80 dark:text-pearl-white/80 leading-relaxed font-light">
                         <ReactMarkdown>{content}</ReactMarkdown>
                       </div>
                     </div>
                   </div>
                 );
               })()}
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
    </div>
  );
}
