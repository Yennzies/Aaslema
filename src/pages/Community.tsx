import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { User, MessageSquare, Heart, Share2, Search, Filter, PlusCircle, Tag, Globe, MapPin, TrendingUp, X, Send, Loader2, Image as ImageIcon, Sparkles, MoreVertical, Plus } from 'lucide-react';
import imageCompression from 'browser-image-compression';
import { cities } from '../data/cities';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  increment, 
  updateDoc, 
  doc, 
  getDoc,
  setDoc,
  deleteDoc
} from 'firebase/firestore';

interface Post {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  userAvatarUrl?: string;
  cityId: string;
  cityName: string;
  title: string;
  content: string;
  imageUrl?: string;
  imageUrls?: string[];
  likes: number;
  comments: number;
  tags: string[];
  createdAt: any;
  likedByMe?: boolean;
}

function PostImageSlider({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return;
    const interval = setInterval(() => {
      setIndex(prev => (prev + 1) % images.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [images.length]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.img 
          key={images[index]}
          src={images[index]} 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.6 }}
          className="w-full h-full object-cover" 
          alt="Post highlight" 
        />
      </AnimatePresence>
      {images.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
          {images.map((_, i) => (
            <div key={i} className={`h-1 rounded-full transition-all ${i === index ? 'w-6 bg-tunisian-red' : 'w-1.5 bg-white/40'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Community() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeForum, setActiveForum] = useState(location.state?.filter || 'global');
  const [posts, setPosts] = useState<Post[]>([]);
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [newPost, setNewPost] = useState({ title: '', content: '', cityId: '', tags: '', imageUrls: [] as string[] });
  const [submitting, setSubmitting] = useState(false);
  const [reportingPost, setReportingPost] = useState<Post | null>(null);
  const [reportReason, setReportReason] = useState('');

  const isOwner = (uid: string) => auth.currentUser?.uid === uid;

  const openEditModal = (e: React.MouseEvent, post: Post) => {
    e.stopPropagation();
    setEditingPost(post);
    setNewPost({
      title: post.title,
      content: post.content,
      cityId: post.cityId,
      tags: post.tags.join(', '),
      imageUrls: post.imageUrls || (post.imageUrl ? [post.imageUrl] : [])
    });
    setIsModalOpen(true);
  };

  useEffect(() => {
    let q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    
    if (activeForum !== 'global') {
      q = query(collection(db, 'posts'), where('cityId', '==', activeForum), orderBy('createdAt', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Post[];
      setPosts(postsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [activeForum]);

  // Track user's likes across all visible posts
  useEffect(() => {
    if (!auth.currentUser) {
      setUserLikes(new Set());
      return;
    }

    // We can't easily listen to ALL likes for ALL posts in one go without a massive query
    // For this demo, we'll just track likes for the posts currently in view
    // A better way is to have a subcollection or a 'likedBy' array, but let's stick to the established pattern
    const unsubscribes: (() => void)[] = [];
    posts.forEach(post => {
      const likeRef = doc(db, 'posts', post.id, 'likes', auth.currentUser!.uid);
      const unsub = onSnapshot(likeRef, (snap) => {
        if (snap.exists()) {
          setUserLikes(prev => new Set(prev).add(post.id));
        } else {
          setUserLikes(prev => {
            const next = new Set(prev);
            next.delete(post.id);
            return next;
          });
        }
      });
      unsubscribes.push(unsub);
    });

    return () => unsubscribes.forEach(u => u());
  }, [posts, auth.currentUser]);

  const handleLike = async (e: React.MouseEvent, post: Post) => {
    e.stopPropagation();
    if (!auth.currentUser) {
      alert("Please sign in to like!");
      return;
    }

    const isLiked = userLikes.has(post.id);
    const likeRef = doc(db, 'posts', post.id, 'likes', auth.currentUser.uid);
    const postRef = doc(db, 'posts', post.id);

    try {
      if (isLiked) {
        await deleteDoc(likeRef);
        await updateDoc(postRef, { likes: increment(-1) });
      } else {
        await setDoc(likeRef, { at: serverTimestamp() });
        await updateDoc(postRef, { likes: increment(1) });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes`);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      alert("Please sign in to post!");
      return;
    }

    if (!newPost.title || !newPost.content || !newPost.cityId) {
      alert("Please fill all fields");
      return;
    }

    setSubmitting(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};

      const cityName = cities.find(c => c.id === newPost.cityId)?.name || 'Tunisia';
      
      if (editingPost) {
        await updateDoc(doc(db, 'posts', editingPost.id), {
          title: newPost.title,
          content: newPost.content,
          cityId: newPost.cityId,
          cityName,
          tags: newPost.tags.split(',').map(t => t.trim()).filter(t => t !== ''),
          imageUrls: newPost.imageUrls
        });
      } else {
        await addDoc(collection(db, 'posts'), {
          userId: auth.currentUser.uid,
          userEmail: auth.currentUser.email,
          userName: userData.fullName || auth.currentUser.displayName || auth.currentUser.email?.split('@')[0],
          userAvatarUrl: userData.avatarUrl || userData.photoUrl || auth.currentUser.photoURL || null,
          title: newPost.title,
          content: newPost.content,
          imageUrls: newPost.imageUrls,
          cityId: newPost.cityId,
          cityName,
          tags: newPost.tags.split(',').map(t => t.trim()).filter(t => t !== ''),
          likes: 0,
          comments: 0,
          createdAt: serverTimestamp()
        });
      }

      setIsModalOpen(false);
      setEditingPost(null);
      setNewPost({ title: '', content: '', cityId: '', tags: '', imageUrls: [] });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'posts');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !reportingPost || !reportReason.trim()) return;

    try {
      await addDoc(collection(db, 'reports'), {
        postId: reportingPost.id,
        reporterId: auth.currentUser.uid,
        reason: reportReason,
        createdAt: serverTimestamp()
      });
      setReportingPost(null);
      setReportReason('');
      alert("Post reported. Thank you for keeping the community safe.");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'reports');
    }
  };

  const filteredPosts = posts.filter(p => 
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 flex flex-col lg:flex-row gap-12 dark:bg-neutral-900 bg-pearl-white">
      {/* City Forums Sidebar */}
      <div className="lg:w-1/4 space-y-8">
        <div className="glass-card p-8 border-none shadow-2xl">
           <h3 className="text-2xl font-bold mb-8 flex items-center gap-3">
             <MapPin className="text-tunisian-red" /> Sub-Forums
           </h3>
           <div className="space-y-2">
             <button 
               onClick={() => setActiveForum('global')}
               className={`flex items-center justify-between w-full p-4 rounded-2xl transition-all ${activeForum === 'global' ? 'bg-tunisian-red text-white shadow-lg shadow-tunisian-red/20' : 'hover:bg-pearl-white dark:hover:bg-neutral-700 text-deep-ink/60 dark:text-pearl-white/40'}`}
             >
               <div className="flex items-center gap-3">
                 <Globe size={18} />
                 <span className="font-bold">Global Feed</span>
               </div>
               {activeForum === 'global' && <div className="w-2 h-2 bg-white rounded-full animate-pulse" />}
             </button>
             
             {cities.map(city => (
               <button 
                 key={city.id}
                 onClick={() => setActiveForum(city.id)}
                 className={`flex items-center justify-between w-full p-4 rounded-2xl transition-all ${activeForum === city.id ? 'bg-tunisian-red text-white shadow-lg shadow-tunisian-red/20' : 'hover:bg-pearl-white dark:hover:bg-neutral-700 text-deep-ink/60 dark:text-pearl-white/40'}`}
               >
                 <div className="flex items-center gap-3">
                   <div className={`w-2 h-2 rounded-full ${activeForum === city.id ? 'bg-white' : 'bg-tunisian-red/30'}`} />
                   <span className="font-medium text-sm">{city.name}</span>
                 </div>
                 <span className="text-[10px] font-mono opacity-50 uppercase tracking-tighter">Enter</span>
               </button>
             ))}
           </div>
        </div>

        <div className="bg-deep-ink text-pearl-white p-8 rounded-[2.5rem] relative overflow-hidden group border border-white/10">
           <div className="relative z-10">
             <TrendingUp className="text-tunisian-red mb-4" />
             <h4 className="text-xl font-bold mb-4 italic">Forum Stats</h4>
             <div className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-white/40">Active Nomads</span>
                  <span className="font-bold">1,240</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-white/40">Daily Posts</span>
                  <span className="font-bold">45</span>
                </div>
             </div>
             <button 
                onClick={() => setIsModalOpen(true)}
                className="w-full mt-8 bg-tunisian-red text-white py-3 rounded-full font-bold shadow-lg hover:scale-105 transition-all text-xs uppercase tracking-widest"
              >
                Share Secret Spot
             </button>
           </div>
           <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-tunisian-red/10 rounded-full blur-2xl transition-all" />
        </div>
      </div>

      {/* Main Feed */}
      <div className="lg:w-3/4 flex flex-col gap-12">
         {/* Controls */}
         <div className="flex flex-col sm:flex-row gap-6 items-center">
           <div className="relative flex-grow w-full">
             <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-deep-ink/20 dark:text-pearl-white/20" size={24} />
             <input 
               type="text" 
               placeholder={`Search in ${activeForum === 'global' ? 'all forums' : cities.find(c => c.id === activeForum)?.name}...`}
               className="w-full bg-white dark:bg-neutral-800 border border-deep-ink/5 dark:border-white/5 rounded-3xl py-6 pl-16 pr-8 focus:outline-none focus:ring-2 focus:ring-tunisian-red/20 dark:text-pearl-white transition-all shadow-2xl"
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
             />
           </div>
           <button 
             onClick={() => setIsModalOpen(true)}
             className="btn-primary w-full sm:w-auto flex items-center justify-center gap-3 px-10 py-5"
           >
             <PlusCircle size={24} /> New Post
           </button>
         </div>

         {/* Feed */}
         <div className="space-y-8 min-h-[400px]">
           <div className="flex items-center justify-between px-4">
             <h2 className="text-4xl font-bold italic dark:text-white">
               {activeForum === 'global' ? 'Featured Highlights' : `${cities.find(c => c.id === activeForum)?.name} Forum`}
             </h2>
             <div className="flex items-center gap-2 text-deep-ink/30 dark:text-pearl-white/20">
               <Filter size={18} />
               <span className="text-xs uppercase tracking-widest font-bold">LatestFirst</span>
             </div>
           </div>

           {loading ? (
             <div className="flex flex-col items-center justify-center py-24 gap-4">
                <Loader2 className="animate-spin text-tunisian-red" size={48} />
                <p className="text-deep-ink/40 font-bold uppercase tracking-widest text-xs">Loading Conversations...</p>
             </div>
           ) : filteredPosts.length === 0 ? (
             <div className="glass-card p-24 text-center border-dashed border-2">
                <MessageSquare size={64} className="mx-auto mb-6 text-deep-ink/10" />
                <h3 className="text-2xl font-bold dark:text-white">No discussions yet</h3>
                <p className="text-deep-ink/40 dark:text-pearl-white/40 mb-8">Be the first nomad to start a conversation in this forum!</p>
                <button onClick={() => setIsModalOpen(true)} className="btn-primary px-10">Start Thread</button>
             </div>
           ) : (
             <AnimatePresence mode="popLayout">
               {filteredPosts.map((post, i) => (
                 <motion.div
                   key={post.id}
                   layout
                   initial={{ opacity: 0, scale: 0.95 }}
                   animate={{ opacity: 1, scale: 1 }}
                   exit={{ opacity: 0, scale: 0.95 }}
                   transition={{ duration: 0.4 }}
                   onClick={() => navigate(`/community/post/${post.id}`)}
                   className="glass-card p-10 hover:shadow-3xl transition-all cursor-pointer group border-none"
                 >
                    <div className="flex items-center gap-4 mb-8">
                      <div className="w-14 h-14 bg-pearl-white dark:bg-neutral-700 rounded-2xl flex items-center justify-center text-deep-ink/20 dark:text-pearl-white/10 shadow-inner overflow-hidden border border-black/5">
                        {post.userAvatarUrl ? (
                          <img src={post.userAvatarUrl} className="w-full h-full object-cover" alt="User avatar" />
                        ) : (
                          <User size={28} />
                        )}
                      </div>
                      <div>
                        <h5 className="font-bold text-lg tracking-tight dark:text-off-white group-hover:text-tunisian-red transition-colors">
                          {post.userName || post.userEmail.split('@')[0]}
                        </h5>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] uppercase tracking-widest text-deep-ink/30 dark:text-pearl-white/20 font-bold">
                            {post.createdAt?.toDate().toLocaleDateString() || 'Recently'}
                          </span>
                          <div className="w-1 h-1 bg-tunisian-red rounded-full" />
                          <span className="text-[10px] uppercase tracking-widest text-tunisian-red font-bold">{post.cityName}</span>
                        </div>
                      </div>
                      <div className="ml-auto flex gap-2">
                        {post.tags.map(tag => (
                          <span key={tag} className="text-[9px] uppercase font-extrabold tracking-[0.1em] text-white bg-deep-ink dark:bg-neutral-700 px-3 py-1.5 rounded-lg">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <h3 className="text-3xl mb-6 font-serif italic dark:text-pearl-white group-hover:translate-x-2 transition-transform duration-300">{post.title}</h3>
                    
                    {(post.imageUrls || post.imageUrl) && (
                      <div className="mb-6 rounded-[2rem] overflow-hidden border border-black/5 dark:border-white/5 shadow-inner aspect-video">
                        {post.imageUrls && post.imageUrls.length > 0 ? (
                          <PostImageSlider images={post.imageUrls} />
                        ) : (
                          <img src={post.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-700" alt="Post highlight" />
                        )}
                      </div>
                    )}

                    <p className="text-xl text-deep-ink/60 dark:text-pearl-white/60 font-light leading-relaxed mb-8 line-clamp-3">
                      {post.content}
                    </p>

                    <div className="flex items-center gap-8 pt-8 border-t border-deep-ink/5 dark:border-white/5">
                      <button 
                        onClick={(e) => handleLike(e, post)}
                        className={`flex items-center gap-3 transition-all scale-100 hover:scale-110 ${userLikes.has(post.id) ? 'text-tunisian-red' : 'text-deep-ink/40 dark:text-pearl-white/30 hover:text-tunisian-red'}`}
                      >
                        <Heart size={22} className={userLikes.has(post.id) ? "fill-tunisian-red" : "group-hover:fill-tunisian-red/10"} />
                        <span className="text-lg font-bold font-mono tracking-tighter">{post.likes}</span>
                      </button>
                      <div className="flex items-center gap-3 text-deep-ink/40 dark:text-pearl-white/30 hover:text-deep-ink dark:hover:text-pearl-white transition-all scale-100 hover:scale-110">
                        <MessageSquare size={22} />
                        <span className="text-lg font-bold font-mono tracking-tighter">{post.comments}</span>
                      </div>
                      <div className="ml-auto flex items-center gap-4">
                        {isOwner(post.userId) && (
                          <button 
                            onClick={(e) => openEditModal(e, post)}
                            className="text-[10px] font-black uppercase tracking-widest text-tunisian-red hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setReportingPost(post);
                          }}
                          className="text-deep-ink/10 dark:text-white/5 hover:text-tunisian-red transition-colors"
                        >
                          <MoreVertical size={20} />
                        </button>
                        <Share2 size={22} className="text-deep-ink/10 dark:text-white/5 hover:text-tunisian-red" />
                      </div>
                    </div>
                 </motion.div>
               ))}
             </AnimatePresence>
           )}
         </div>
      </div>

      {/* New Post Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-pearl-white dark:bg-neutral-800 w-full max-w-5xl rounded-[3rem] shadow-3xl relative z-10 overflow-hidden"
            >
               <div className="p-8 sm:p-14">
                  <div className="flex items-center justify-between mb-12">
                    <div>
                      <h2 className="text-4xl font-serif italic dark:text-white mb-2">{editingPost ? 'Refine Your Story' : 'Create New Entry'}</h2>
                      <p className="text-deep-ink/40 dark:text-pearl-white/40 text-xs font-bold uppercase tracking-widest">{editingPost ? 'Update your insights for the community' : 'Share your nomadic wisdom with the community'}</p>
                    </div>
                    <button onClick={() => setIsModalOpen(false)} className="p-4 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-all">
                       <X className="dark:text-white" />
                    </button>
                  </div>

                  <form onSubmit={handleCreatePost} className="grid grid-cols-1 md:grid-cols-2 gap-12">
                     <div className="space-y-8">
                        <div className="space-y-2">
                           <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Topic Headline</label>
                           <input 
                             required
                             type="text" 
                             placeholder="e.g. The forgotten ruins of Dougga..."
                             className="w-full bg-black/5 dark:bg-white/5 border-none rounded-[1.5rem] py-6 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20 font-medium"
                             value={newPost.title}
                             onChange={e => setNewPost({...newPost, title: e.target.value})}
                           />
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                           <div className="space-y-2">
                             <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Region</label>
                             <select 
                               required
                               className="w-full bg-black/5 dark:bg-white/5 border-none rounded-[1.5rem] py-6 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white appearance-none cursor-pointer"
                               value={newPost.cityId}
                               onChange={e => setNewPost({...newPost, cityId: e.target.value})}
                             >
                                <option value="" disabled>Select Location</option>
                                {cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                             </select>
                           </div>
                           <div className="space-y-2">
                             <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Categorization</label>
                             <input 
                               type="text" 
                               placeholder="e.g. food, hike, solo"
                               className="w-full bg-black/5 dark:bg-white/5 border-none rounded-[1.5rem] py-6 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20"
                               value={newPost.tags}
                               onChange={e => setNewPost({...newPost, tags: e.target.value})}
                             />
                           </div>
                        </div>

                         <div className="space-y-2">
                            <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Visual Evidence (Choose multiple)</label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                              {newPost.imageUrls.map((url, i) => (
                                <div key={i} className="h-32 rounded-[1rem] overflow-hidden relative shadow-lg border-2 border-white dark:border-neutral-700">
                                  <img src={url} className="w-full h-full object-cover" alt="Preview" />
                                  <button 
                                    type="button"
                                    onClick={() => setNewPost({...newPost, imageUrls: newPost.imageUrls.filter((_, idx) => idx !== i)})}
                                    className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-white p-1.5 rounded-lg hover:bg-tunisian-red transition-all"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ))}
                              {newPost.imageUrls.length < 5 && (
                                <label className="h-32 border-2 border-dashed border-deep-ink/10 dark:border-white/10 rounded-[1rem] flex flex-col items-center justify-center cursor-pointer hover:border-tunisian-red/30 transition-all group bg-black/5 dark:bg-white/5">
                                  <Plus size={20} className="text-tunisian-red" />
                                  <input 
                                    type="file" 
                                    multiple
                                    accept="image/*" 
                                    className="hidden" 
                                    onChange={async (e) => {
                                      const files = Array.from(e.target.files || []);
                                      const options = {
                                        maxSizeMB: 0.1,
                                        maxWidthOrHeight: 1280,
                                        useWebWorker: true,
                                      };
                                      
                                      for (const file of files) {
                                        try {
                                          const compressedBlob = await imageCompression(file, options);
                                          const reader = new FileReader();
                                          reader.onload = () => {
                                            setNewPost(prev => ({...prev, imageUrls: [...prev.imageUrls, reader.result as string].slice(0, 5)}));
                                          };
                                          reader.readAsDataURL(compressedBlob);
                                        } catch (error) {
                                          console.error("Compression error:", error);
                                        }
                                      }
                                    }} 
                                  />
                                </label>
                              )}
                            </div>
                         </div>
                     </div>

                     <div className="flex flex-col gap-8">
                        <div className="space-y-2 flex-grow flex flex-col">
                           <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Narrative Content</label>
                           <textarea 
                             required
                             placeholder="Capture the essence of your journey... (min 20 characters)"
                             className="w-full flex-grow bg-black/5 dark:bg-white/5 border-none rounded-[2rem] py-8 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20 resize-none text-lg font-light leading-relaxed"
                             value={newPost.content}
                             onChange={e => setNewPost({...newPost, content: e.target.value})}
                           />
                        </div>

                        <button 
                          disabled={submitting || newPost.content.length < 20}
                          className="w-full btn-primary py-8 text-sm font-black uppercase tracking-[0.4em] flex items-center justify-center gap-4 shadow-3xl disabled:opacity-50 hover:gap-6 transition-all"
                        >
                           {submitting ? <Loader2 className="animate-spin" /> : <Send size={24} />}
                           {submitting ? 'Authenticating...' : (editingPost ? 'Save Changes' : 'Publish Experience')}
                        </button>
                     </div>
                  </form>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reporting Modal */}
      <AnimatePresence>
        {reportingPost && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setReportingPost(null)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-pearl-white dark:bg-neutral-800 w-full max-w-md rounded-[2.5rem] shadow-3xl relative z-10 overflow-hidden"
            >
               <div className="p-10">
                 <h3 className="text-2xl font-serif italic mb-6 dark:text-white">Flag Content</h3>
                 <form onSubmit={handleReportPost} className="space-y-6">
                    <textarea 
                      required
                      placeholder="Why are you reporting this post?"
                      className="w-full bg-black/5 dark:bg-white/5 border-none rounded-2xl p-6 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white"
                      value={reportReason}
                      onChange={e => setReportReason(e.target.value)}
                    />
                    <div className="flex gap-4">
                      <button 
                        type="button" 
                        onClick={() => setReportingPost(null)}
                        className="flex-grow py-4 text-xs font-black uppercase tracking-widest text-deep-ink/40 dark:text-white/40 hover:text-deep-ink transition-colors"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        className="flex-grow bg-tunisian-red text-white py-4 rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg shadow-tunisian-red/20"
                      >
                        Submit Report
                      </button>
                    </div>
                 </form>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
