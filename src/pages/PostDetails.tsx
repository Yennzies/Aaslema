import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  MessageSquare, 
  Heart, 
  Share2, 
  User, 
  MapPin, 
  Calendar, 
  Send, 
  Loader2, 
  MoreVertical,
  X,
  Plus,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Clock,
  AlertTriangle
} from 'lucide-react';
import imageCompression from 'browser-image-compression';
import { cities } from '../data/cities';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  doc, 
  getDoc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  addDoc, 
  serverTimestamp, 
  updateDoc, 
  increment,
  setDoc,
  deleteDoc,
  where,
  limit,
  getDocs
} from 'firebase/firestore';

interface Post {
  id: string;
  userId: string;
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
}

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string;
  content: string;
  createdAt: any;
  likes?: number;
  imageUrl?: string;
}

function PostImageSlider({ images, onImageClick }: { images: string[], onImageClick: (url: string) => void }) {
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
          onClick={(e) => { e.stopPropagation(); onImageClick(images[index]); }}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.6 }}
          className="w-full h-full object-cover cursor-pointer" 
          alt="Post highlight" 
        />
      </AnimatePresence>
      {images.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
          {images.map((_, i) => (
            <div key={i} className={`h-1 mx-0.5 rounded-full transition-all ${i === index ? 'w-6 bg-tunisian-red' : 'w-1.5 bg-white/40'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function CommentCard({ 
  comment, 
  postId, 
  delay, 
  onReport,
  onImageClick 
}: { 
  comment: Comment, 
  postId: string, 
  delay: number,
  onReport: (id: string, type: 'comment' | 'reply') => void,
  onImageClick: (url: string) => void
}) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyImage, setReplyImage] = useState<string | null>(null);
  const [replies, setReplies] = useState<Comment[]>([]);
  const [submittingReply, setSubmittingReply] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likedReplies, setLikedReplies] = useState<Set<string>>(new Set());

  useEffect(() => {
    const q = query(collection(db, 'posts', postId, 'comments', comment.id, 'replies'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snap) => {
      setReplies(snap.docs.map(d => ({ id: d.id, ...d.data() } as Comment)));
    });
  }, [postId, comment.id]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const likeRef = doc(db, 'posts', postId, 'comments', comment.id, 'likes', auth.currentUser.uid);
    return onSnapshot(likeRef, (snap) => {
      setIsLiked(snap.exists());
    });
  }, [postId, comment.id]);

  useEffect(() => {
    if (!auth.currentUser) return;
    // This is slightly inefficient but okay for a few replies
    // A better way would be to fetch this info in the replies sync if we had a flat structure
    // But individual listeners are fine for now
  }, [replies]);

  const handleLike = async () => {
    if (!auth.currentUser) return;
    const likeRef = doc(db, 'posts', postId, 'comments', comment.id, 'likes', auth.currentUser.uid);
    const commentRef = doc(db, 'posts', postId, 'comments', comment.id);
    
    try {
      if (isLiked) {
        await deleteDoc(likeRef);
        await updateDoc(commentRef, { likes: increment(-1) });
      } else {
        await setDoc(likeRef, { at: serverTimestamp() });
        await updateDoc(commentRef, { likes: increment(1) });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLikeReply = async (replyId: string, currentLiked: boolean) => {
    if (!auth.currentUser) return;
    const likeRef = doc(db, 'posts', postId, 'comments', comment.id, 'replies', replyId, 'likes', auth.currentUser.uid);
    const replyRef = doc(db, 'posts', postId, 'comments', comment.id, 'replies', replyId);

    try {
      if (currentLiked) {
        await deleteDoc(likeRef);
        await updateDoc(replyRef, { likes: increment(-1) });
      } else {
        await setDoc(likeRef, { at: serverTimestamp() });
        await updateDoc(replyRef, { likes: increment(1) });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !replyText.trim()) return;
    setSubmittingReply(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};

      await addDoc(collection(db, 'posts', postId, 'comments', comment.id, 'replies'), {
        userId: auth.currentUser.uid,
        userName: userData.fullName || auth.currentUser.displayName || auth.currentUser.email?.split('@')[0],
        userAvatarUrl: userData.avatarUrl || userData.photoUrl || auth.currentUser.photoURL || null,
        content: replyText.trim(),
        imageUrl: replyImage,
        createdAt: serverTimestamp(),
        likes: 0
      });
      await updateDoc(doc(db, 'posts', postId), {
        comments: increment(1)
      });
      setReplyText('');
      setReplyImage(null);
      setShowReplyForm(false);
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingReply(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay }}
        className="glass-card p-8 border-none shadow-xl flex gap-6"
      >
        <div className="w-14 h-14 rounded-2xl bg-pearl-white dark:bg-neutral-700 overflow-hidden shrink-0">
          <img 
            src={comment.userAvatarUrl || `https://ui-avatars.com/api/?name=${comment.userName}&background=EB2D3B&color=fff`} 
            alt={comment.userName} 
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-grow">
          <div className="flex items-center justify-between mb-2">
            <h5 className="font-bold dark:text-off-white">{comment.userName}</h5>
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase font-black tracking-widest text-deep-ink/20 dark:text-white/10">
                {comment.createdAt?.toDate ? comment.createdAt.toDate().toLocaleDateString() : 'Just now'}
              </span>
              <button 
                onClick={() => onReport(comment.id, 'comment')}
                className="text-deep-ink/10 dark:text-white/10 hover:text-tunisian-red transition-colors"
              >
                <MoreVertical size={14} />
              </button>
            </div>
          </div>
          <p className="text-lg font-light text-deep-ink/60 dark:text-pearl-white/60 leading-relaxed mb-4">
            {comment.content}
          </p>
          
          {comment.imageUrl && (
            <div className="mb-4 rounded-2xl overflow-hidden max-w-sm shadow-lg border border-deep-ink/5 dark:border-white/5 cursor-pointer hover:scale-[1.02] transition-transform">
              <img 
                src={comment.imageUrl} 
                alt="Comment attachment" 
                className="w-full h-auto object-cover max-h-64"
                onClick={() => onImageClick(comment.imageUrl!)}
              />
            </div>
          )}

          <div className="flex items-center gap-6">
            <motion.button 
              whileTap={{ scale: 0.9 }}
              onClick={handleLike}
              className={`flex items-center gap-2 text-xs font-bold transition-all ${isLiked ? 'text-tunisian-red' : 'text-deep-ink/20 dark:text-white/20 hover:text-tunisian-red'}`}
            >
              <Heart size={14} className={isLiked ? 'fill-tunisian-red animate-pulse' : ''} />
              {comment.likes || 0}
            </motion.button>
            <button 
              onClick={() => setShowReplyForm(!showReplyForm)}
              className="text-xs font-bold text-deep-ink/20 dark:text-white/20 hover:text-deep-ink transition-all"
            >
              Reply
            </button>
          </div>

          {showReplyForm && (
            <motion.form 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleReply} 
              className="mt-6 flex flex-col gap-3"
            >
              <div className="flex gap-3">
                <input 
                  autoFocus
                  className="flex-grow bg-black/5 dark:bg-white/5 border-none rounded-xl px-4 py-2 text-sm"
                  placeholder="Write a reply..."
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                />
                <label className="bg-black/5 dark:bg-white/5 p-2 rounded-xl cursor-pointer hover:bg-tunisian-red/10 transition-colors">
                  <Plus size={16} className="text-deep-ink/40 dark:text-white/40" />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const options = { maxSizeMB: 0.1, maxWidthOrHeight: 1280, useWebWorker: true };
                        try {
                          const compressedBlob = await imageCompression(file, options);
                          const reader = new FileReader();
                          reader.onload = () => setReplyImage(reader.result as string);
                          reader.readAsDataURL(compressedBlob);
                        } catch (err) { console.error(err); }
                      }
                    }} 
                  />
                </label>
                <button disabled={submittingReply} className="bg-tunisian-red text-white px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50">
                  {submittingReply ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </div>
              {replyImage && (
                <div className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0 group border border-deep-ink/5 dark:border-white/5">
                  <img src={replyImage} className="w-full h-full object-cover" alt="Reply preview" />
                  <button 
                    type="button" 
                    onClick={() => setReplyImage(null)}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X size={14} className="text-white" />
                  </button>
                </div>
              )}
            </motion.form>
          )}
        </div>
      </motion.div>

      {/* Replies List */}
      {replies.length > 0 && (
        <div className="ml-16 space-y-4 border-l-2 border-deep-ink/5 dark:border-white/5 pl-8">
          {replies.map((reply, i) => (
            <ReplyItem 
              key={reply.id} 
              reply={reply} 
              postId={postId} 
              commentId={comment.id} 
              onLikeReply={handleLikeReply}
              onReport={(id) => onReport(id, 'reply')}
              onImageClick={onImageClick}
              delay={i * 0.1} 
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ReplyItem({ reply, postId, commentId, onLikeReply, onReport, onImageClick, delay }: { 
  reply: Comment, 
  postId: string, 
  commentId: string, 
  onLikeReply: (id: string, liked: boolean) => void,
  onReport: (id: string) => void,
  onImageClick: (url: string) => void,
  delay: number 
}) {
  const [isLiked, setIsLiked] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    const likeRef = doc(db, 'posts', postId, 'comments', commentId, 'replies', reply.id, 'likes', auth.currentUser.uid);
    return onSnapshot(likeRef, (snap) => {
      setIsLiked(snap.exists());
    });
  }, [postId, commentId, reply.id]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay }}
      className="flex gap-4 p-4 rounded-3xl bg-black/5 dark:bg-white/5 relative"
    >
        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0">
        <img 
          src={reply.userAvatarUrl || `https://ui-avatars.com/api/?name=${reply.userName}&background=EB2D3B&color=fff`} 
          alt={reply.userName} 
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex-grow">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <h6 className="text-sm font-bold dark:text-white">{reply.userName}</h6>
            <span className="text-[8px] uppercase font-bold text-deep-ink/20 dark:text-white/10">
              {reply.createdAt?.toDate ? reply.createdAt.toDate().toLocaleDateString() : 'Just now'}
            </span>
          </div>
          <button 
            onClick={() => onReport(reply.id)}
            className="text-deep-ink/10 dark:text-white/10 hover:text-tunisian-red transition-colors"
          >
            <MoreVertical size={12} />
          </button>
        </div>
        <p className="text-sm text-deep-ink/60 dark:text-pearl-white/60 leading-relaxed font-light mb-2">
          {reply.content}
        </p>

        {reply.imageUrl && (
          <div className="mb-4 rounded-xl overflow-hidden max-w-[200px] shadow-md border border-deep-ink/5 dark:border-white/5 cursor-pointer hover:scale-[1.02] transition-transform">
            <img 
              src={reply.imageUrl} 
              alt="Reply attachment" 
              className="w-full h-auto object-cover max-h-40"
              onClick={() => onImageClick(reply.imageUrl!)}
            />
          </div>
        )}

        <motion.button 
          whileTap={{ scale: 0.9 }}
          onClick={() => onLikeReply(reply.id, isLiked)}
          className={`flex items-center gap-2 text-[10px] font-bold transition-all ${isLiked ? 'text-tunisian-red' : 'text-deep-ink/20 dark:text-white/20 hover:text-tunisian-red'}`}
        >
          <Heart size={10} className={isLiked ? 'fill-tunisian-red animate-pulse' : ''} />
          {reply.likes || 0}
        </motion.button>
      </div>
    </motion.div>
  );
}

export default function PostDetails() {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [lightbox, setLightbox] = useState<{ images: string[], index: number } | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reportingTarget, setReportingTarget] = useState<{ id: string, type: 'post' | 'comment' | 'reply' } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'likes'>('recent');
  const [commentImage, setCommentImage] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', content: '', cityId: '', tags: '', imageUrls: [] as string[] });
  const [authorInfo, setAuthorInfo] = useState<{ nationality?: string, postCount?: number } | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<Post[]>([]);

  const openEditModal = () => {
    if (!post) return;
    setEditForm({
      title: post.title,
      content: post.content,
      cityId: post.cityId,
      tags: post.tags.join(', '),
      imageUrls: post.imageUrls || (post.imageUrl ? [post.imageUrl] : [])
    });
    setIsEditModalOpen(true);
  };

  const handleUpdatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !postId || !post) return;
    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'posts', postId), {
        title: editForm.title,
        content: editForm.content,
        cityId: editForm.cityId,
        tags: editForm.tags.split(',').map(t => t.trim()).filter(t => t !== ''),
        imageUrls: editForm.imageUrls
      });
      setIsEditModalOpen(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `posts/${postId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isOwner = (uid: string) => auth.currentUser?.uid === uid;

  useEffect(() => {
    if (!postId) return;

    // Fetch Post Details
    const unsubscribePost = onSnapshot(doc(db, 'posts', postId), (docSnap) => {
      if (docSnap.exists()) {
        setPost({ id: docSnap.id, ...docSnap.data() } as Post);
      } else {
        navigate('/community');
      }
      setLoading(false);
    }, (error) => {
      console.error("Error fetching post:", error);
      setLoading(false);
    });

    // Fetch Comments
    const commentsQuery = query(
      collection(db, 'posts', postId, 'comments'),
      orderBy(sortBy === 'recent' ? 'createdAt' : 'likes', 'desc')
    );
    const unsubscribeComments = onSnapshot(commentsQuery, (snapshot) => {
      const commentsData = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as Comment[];
      setComments(commentsData);
    });

    // Check if liked
    if (auth.currentUser) {
      const likeRef = doc(db, 'posts', postId, 'likes', auth.currentUser.uid);
      const unsubscribeLike = onSnapshot(likeRef, (snap) => {
        setIsLiked(snap.exists());
      });
      return () => {
        unsubscribePost();
        unsubscribeComments();
        unsubscribeLike();
      };
    }

    return () => {
      unsubscribePost();
      unsubscribeComments();
    };
  }, [postId, navigate, sortBy]);

  // Fetch Author Info and Related Posts
  useEffect(() => {
    if (!post) return;

    const fetchAuthorInfo = async () => {
      try {
        const userRef = doc(db, 'users', post.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          
          // Also count their posts
          const postsQuery = query(collection(db, 'posts'), where('userId', '==', post.userId));
          const postsSnap = await getDocs(postsQuery);
          
          setAuthorInfo({
            nationality: userData.nationality,
            postCount: postsSnap.size
          });
        }
      } catch (err) {
        console.error("Error fetching author info:", err);
      }
    };

    const fetchRelatedPosts = async () => {
      try {
        // Fetch posts from the same city or with similar tags
        const relatedQuery = query(
          collection(db, 'posts'), 
          where('cityId', '==', post.cityId),
          limit(20)
        );
        const relatedSnap = await getDocs(relatedQuery);
        let posts = relatedSnap.docs
          .map(d => ({ id: d.id, ...d.data() } as Post))
          .filter(p => p.id !== post.id);

        // If not enough posts from city, fetch by tags
        if (posts.length < 4 && post.tags && post.tags.length > 0) {
          const tagsQuery = query(
            collection(db, 'posts'),
            where('tags', 'array-contains-any', post.tags.slice(0, 10)),
            limit(20)
          );
          const tagsSnap = await getDocs(tagsQuery);
          const tagPosts = tagsSnap.docs
            .map(d => ({ id: d.id, ...d.data() } as Post))
            .filter(p => p.id !== post.id && !posts.find(ep => ep.id === p.id));
          posts = [...posts, ...tagPosts];
        }

        const sortedPosts = posts
          .sort((a, b) => (b.likes || 0) - (a.likes || 0))
          .slice(0, 4);

        setRelatedPosts(sortedPosts);
      } catch (err) {
        console.error("Error fetching related posts:", err);
      }
    };

    fetchAuthorInfo();
    fetchRelatedPosts();
  }, [post]);

  const handleLike = async () => {
    if (!auth.currentUser || !postId || !post) return;

    const likeRef = doc(db, 'posts', postId, 'likes', auth.currentUser.uid);
    const postRef = doc(db, 'posts', postId);

    try {
      if (isLiked) {
        await deleteDoc(likeRef);
        await updateDoc(postRef, { likes: increment(-1) });
      } else {
        await setDoc(likeRef, { at: serverTimestamp() });
        await updateDoc(postRef, { likes: increment(1) });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `posts/${postId}/likes`);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !postId || !reportReason.trim() || !reportingTarget) return;

    try {
      await addDoc(collection(db, 'reports'), {
        targetId: reportingTarget.id,
        targetType: reportingTarget.type,
        postId: postId,
        reporterId: auth.currentUser.uid,
        reason: reportReason,
        createdAt: serverTimestamp()
      });
      setReporting(false);
      setReportingTarget(null);
      setReportReason('');
      alert("Flagged for moderation.");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'reports');
    }
  };

  const openReportModal = (id: string, type: 'post' | 'comment' | 'reply') => {
    setReportingTarget({ id, type });
    setReporting(true);
  };
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !postId || !commentText.trim()) return;

    setIsSubmitting(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};

      await addDoc(collection(db, 'posts', postId, 'comments'), {
        userId: auth.currentUser.uid,
        userName: userData.fullName || auth.currentUser.displayName || auth.currentUser.email?.split('@')[0],
        userAvatarUrl: userData.avatarUrl || userData.photoUrl || auth.currentUser.photoURL || null,
        content: commentText.trim(),
        imageUrl: commentImage,
        createdAt: serverTimestamp()
      });

      await updateDoc(doc(db, 'posts', postId), {
        comments: increment(1)
      });

      setCommentText('');
      setCommentImage(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `posts/${postId}/comments`);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (lightbox && lightbox.images.length > 1) {
        if (e.key === 'ArrowRight') setLightbox(prev => prev ? {...prev, index: (prev.index + 1) % prev.images.length} : null);
        if (e.key === 'ArrowLeft') setLightbox(prev => prev ? {...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length} : null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightbox]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-pearl-white dark:bg-neutral-900">
        <Loader2 className="animate-spin text-tunisian-red" size={48} />
      </div>
    );
  }

  if (!post) return null;

  return (
    <div className="min-h-screen bg-pearl-white dark:bg-neutral-900 pb-24 pt-32">
      <div className="max-w-4xl mx-auto px-4">
        {/* Back Button */}
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-deep-ink/40 dark:text-pearl-white/40 hover:text-tunisian-red transition-all mb-12 group"
        >
          <div className="w-10 h-10 rounded-full border border-deep-ink/5 dark:border-white/5 flex items-center justify-center group-hover:bg-tunisian-red group-hover:text-white group-hover:-translate-x-1 transition-all">
            <ArrowLeft size={20} />
          </div>
          <span className="text-xs font-black uppercase tracking-widest">Back to Forum</span>
        </button>

        <div className="flex flex-col gap-12">
          {/* Main Content Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-10 md:p-16 border-none shadow-3xl overflow-hidden relative"
          >
            {/* Header info */}
            <div className="flex items-center justify-between mb-12">
              <Link to={`/profile/${post.userId}`} className="flex items-center gap-4 group">
                <div className="w-16 h-16 rounded-2xl bg-pearl-white dark:bg-neutral-700 overflow-hidden border border-deep-ink/5 group-hover:border-tunisian-red transition-colors shadow-lg">
                  <img 
                    src={post.userAvatarUrl || `https://ui-avatars.com/api/?name=${post.userName}&background=EB2D3B&color=fff`} 
                    alt={post.userName} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                </div>
                <div>
                  <h4 className="font-bold text-xl dark:text-off-white group-hover:text-tunisian-red transition-colors">{post.userName}</h4>
                  <div className="flex items-center gap-3 text-[10px] uppercase font-black tracking-widest text-deep-ink/30 dark:text-white/20">
                     <span className="text-tunisian-red">{post.cityName}</span>
                     <div className="w-1 h-1 bg-tunisian-red rounded-full" />
                     <span>{post.createdAt?.toDate ? post.createdAt.toDate().toLocaleDateString() : 'Just now'}</span>
                  </div>
                </div>
              </Link>
              <div className="flex items-center gap-3">
                {isOwner(post.userId) && (
                  <button 
                    onClick={openEditModal}
                    className="p-3 bg-tunisian-red/10 text-tunisian-red rounded-2xl border border-tunisian-red font-bold text-xs uppercase tracking-widest hover:bg-tunisian-red hover:text-white transition-all px-6 py-3"
                  >
                    Edit Post
                  </button>
                )}
                <button 
                  onClick={() => openReportModal(postId!, 'post')}
                  className="p-3 bg-pearl-white dark:bg-neutral-700 rounded-2xl border border-deep-ink/5 hover:border-tunisian-red transition-all"
                >
                  <MoreVertical size={20} className="dark:text-white/60" />
                </button>
              </div>
            </div>

            {/* Title & Tags */}
            <div className="mb-10">
              <div className="flex flex-wrap gap-2 mb-6">
                {post.tags?.map(tag => (
                   <span key={tag} className="text-[10px] font-black uppercase tracking-[0.2em] bg-tunisian-red/10 text-tunisian-red px-3 py-1.5 rounded-lg">
                     #{tag}
                   </span>
                ))}
              </div>
              <h1 className="text-4xl md:text-6xl font-serif italic dark:text-white leading-[1.1] mb-8">
                {post.title}
              </h1>
            </div>

            {/* Content Image */}
            {(post.imageUrls || post.imageUrl) && (
              <div className="mb-10 rounded-[3rem] overflow-hidden shadow-2xl aspect-video bg-pearl-white dark:bg-neutral-800 relative group">
                {post.imageUrls && post.imageUrls.length > 0 ? (
                  <PostImageSlider images={post.imageUrls} onImageClick={(url) => {
                    const idx = post.imageUrls!.indexOf(url);
                    setLightbox({ images: post.imageUrls!, index: Math.max(0, idx) });
                  }} />
                ) : (
                  <img 
                    src={post.imageUrl} 
                    onClick={() => setLightbox({ images: [post.imageUrl!], index: 0 })}
                    className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform duration-700" 
                    alt="Post content" 
                  />
                )}
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none flex items-center justify-center">
                   <Sparkles className="text-white" size={48} />
                </div>
              </div>
            )}

            {/* Body */}
            <div className="prose prose-xl dark:prose-invert max-w-none mb-16">
              <p className="text-xl md:text-2xl font-light leading-relaxed text-deep-ink/70 dark:text-pearl-white/70 whitespace-pre-wrap">
                {post.content}
              </p>
            </div>

            {/* Action Bar */}
            <div className="flex items-center gap-8 pt-10 border-t border-deep-ink/5 dark:border-white/5">
              <button 
                onClick={handleLike}
                className={`flex items-center gap-3 py-3 px-6 rounded-2xl border transition-all ${
                  isLiked 
                    ? 'bg-tunisian-red/10 border-tunisian-red text-tunisian-red shadow-lg shadow-tunisian-red/10' 
                    : 'bg-pearl-white dark:bg-neutral-700 border-deep-ink/5 dark:border-white/5 text-deep-ink/40 dark:text-white/30 hover:border-tunisian-red'
                }`}
              >
                <Heart size={24} className={isLiked ? 'fill-tunisian-red' : ''} />
                <span className="text-xl font-black font-mono tracking-tighter">{post.likes}</span>
              </button>
              
              <button 
                onClick={() => setShowCommentForm(!showCommentForm)}
                className={`flex items-center gap-3 py-3 px-6 rounded-2xl bg-pearl-white dark:bg-neutral-700 border transition-all ${showCommentForm ? 'border-tunisian-red text-tunisian-red' : 'border-deep-ink/5 dark:border-white/5 text-deep-ink/40 dark:text-white/30'}`}
              >
                <MessageSquare size={24} />
                <span className="text-xl font-black font-mono tracking-tighter">{post.comments}</span>
              </button>

              <div className="ml-auto flex gap-4">
                <button className="w-12 h-12 flex items-center justify-center bg-pearl-white dark:bg-neutral-700 rounded-2xl border border-deep-ink/5 text-deep-ink/20 dark:text-white/10 hover:text-tunisian-red transition-colors">
                  <Share2 size={24} />
                </button>
              </div>
            </div>
          </motion.div>

          {/* Author Spotlight */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-tunisian-red text-white rounded-[3rem] p-10 md:p-16 shadow-3xl shadow-tunisian-red/20 flex flex-col md:flex-row items-center gap-10 md:gap-20 overflow-hidden relative"
          >
            <div className="absolute top-0 right-0 p-12 opacity-10 pointer-events-none">
              <Sparkles size={200} />
            </div>
            <Link to={`/profile/${post.userId}`} className="relative shrink-0 group">
              <div className="w-32 h-32 md:w-48 md:h-48 rounded-[2.5rem] overflow-hidden border-4 border-white shadow-2xl">
                <img 
                  src={post.userAvatarUrl || `https://ui-avatars.com/api/?name=${post.userName}&background=EB2D3B&color=fff`} 
                  alt={post.userName} 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                />
              </div>
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-white rounded-full flex items-center justify-center text-tunisian-red shadow-lg">
                <User size={24} />
              </div>
            </Link>
            <div className="space-y-6 text-center md:text-left">
              <div className="space-y-2">
                <span className="text-xs font-black uppercase tracking-[0.4em] opacity-60">Insight Contributor</span>
                <h2 className="text-4xl md:text-5xl font-serif italic">{post.userName}</h2>
              </div>
              <p className="text-lg opacity-80 leading-relaxed font-light max-w-xl">
                A nomad weaving stories across Tunisia's hidden landscapes. Explore more perspectives from this explorer's journey.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-8 pt-4">
                <div className="flex flex-col">
                  <span className="text-4xl font-black">{authorInfo?.postCount || 1}</span>
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-60">Journeys Shared</span>
                </div>
                <div className="h-10 w-px bg-white/20 hidden md:block" />
                <div className="flex flex-col">
                  <span className="text-4xl font-black">{authorInfo?.nationality?.substring(0, 2) || '🇹🇳'}</span>
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-60">{authorInfo?.nationality || 'Global Citizen'}</span>
                </div>
                <Link 
                  to={`/profile/${post.userId}`}
                  className="bg-white text-tunisian-red px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-deep-ink hover:text-white transition-all shadow-xl"
                >
                  View Profile
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Related Posts */}
          {relatedPosts.length > 0 && (
            <section className="space-y-12">
              <div className="flex items-center justify-between px-4">
                <h3 className="text-3xl font-serif italic dark:text-white">Related Journeys</h3>
                <Link to="/community" className="text-xs uppercase font-black tracking-widest text-tunisian-red hover:underline">Explore More</Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {relatedPosts.map(p => (
                  <Link 
                    to={`/community/post/${p.id}`} 
                    key={p.id}
                    className="glass-card hover:-translate-y-2 transition-all p-8 flex flex-col group"
                  >
                    <div className="flex items-center gap-4 mb-6">
                      <img 
                        src={p.userAvatarUrl || `https://ui-avatars.com/api/?name=${p.userName}&background=EB2D3B&color=fff`} 
                        className="w-10 h-10 rounded-xl object-cover" 
                        alt={p.userName} 
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold dark:text-white">{p.userName}</span>
                        <span className="text-[8px] uppercase tracking-widest font-black text-tunisian-red">{p.cityName}</span>
                      </div>
                    </div>
                    <h4 className="text-xl font-bold dark:text-white mb-4 group-hover:text-tunisian-red transition-colors line-clamp-1">{p.title}</h4>
                    <p className="text-sm text-deep-ink/40 dark:text-pearl-white/40 line-clamp-2 mb-6 font-light">{p.content}</p>
                    <div className="mt-auto flex items-center justify-between pt-6 border-t border-deep-ink/5 dark:border-white/5">
                      <div className="flex gap-4">
                        <div className="flex items-center gap-1 text-[10px] font-bold text-deep-ink/20"><Heart size={12} /> {p.likes}</div>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-deep-ink/20"><MessageSquare size={12} /> {p.comments}</div>
                      </div>
                      <ChevronRight size={16} className="text-tunisian-red group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Comments Section */}
          <div className="flex flex-col gap-8">
            <div className="flex items-center justify-between px-4">
              <h3 className="text-3xl font-serif italic dark:text-white">Community Notes</h3>
              <div className="flex items-center gap-6">
                <div className="flex bg-black/5 dark:bg-white/5 p-1 rounded-xl">
                  <button 
                    onClick={() => setSortBy('recent')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${sortBy === 'recent' ? 'bg-white dark:bg-neutral-700 shadow-sm text-tunisian-red' : 'text-deep-ink/40 dark:text-white/40'}`}
                  >
                    <Clock size={12} /> Recent
                  </button>
                  <button 
                    onClick={() => setSortBy('likes')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${sortBy === 'likes' ? 'bg-white dark:bg-neutral-700 shadow-sm text-tunisian-red' : 'text-deep-ink/40 dark:text-white/40'}`}
                  >
                    <TrendingUp size={12} /> Popular
                  </button>
                </div>
                <span className="text-xs uppercase font-black tracking-widest text-tunisian-red">{comments.length}</span>
              </div>
            </div>

            {/* Comment Form */}
            <AnimatePresence>
              {showCommentForm && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="glass-card p-8 md:p-10 border-none shadow-2xl bg-white/40 dark:bg-neutral-800/40 backdrop-blur-xl mb-8">
                     <form onSubmit={handleAddComment} className="flex flex-col gap-6">
                      <div className="flex flex-col gap-4">
                        <textarea 
                           rows={3}
                           placeholder="Share your thoughts or tips..."
                           className="w-full bg-pearl-white dark:bg-neutral-900 border-none rounded-3xl p-6 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20"
                           value={commentText}
                           onChange={e => setCommentText(e.target.value)}
                        />
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-tunisian-red cursor-pointer hover:opacity-80 transition-opacity">
                            <Plus size={16} /> Attach Image
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="hidden" 
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const options = { maxSizeMB: 0.1, maxWidthOrHeight: 1280, useWebWorker: true };
                                  try {
                                    const compressedBlob = await imageCompression(file, options);
                                    const reader = new FileReader();
                                    reader.onload = () => setCommentImage(reader.result as string);
                                    reader.readAsDataURL(compressedBlob);
                                  } catch (err) { console.error(err); }
                                }
                              }}
                            />
                          </label>
                          <button 
                            disabled={isSubmitting || !commentText.trim()}
                            className="btn-primary flex items-center gap-3 px-10 py-5 text-sm uppercase tracking-[0.2em] shadow-xl disabled:opacity-50"
                          >
                            {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
                            Add Comment
                          </button>
                        </div>
                      </div>
                      {commentImage && (
                        <div className="relative w-32 h-32 rounded-2xl overflow-hidden group shadow-lg border-2 border-white dark:border-neutral-700">
                          <img src={commentImage} className="w-full h-full object-cover" alt="Comment preview" />
                          <button 
                            type="button" 
                            onClick={() => setCommentImage(null)}
                            className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X size={24} className="text-white" />
                          </button>
                        </div>
                      )}
                     </form>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Comments List */}
            <div className="space-y-6">
              {comments.map((comment, i) => (
                <CommentCard 
                  key={comment.id}
                  comment={comment}
                  postId={postId!}
                  onReport={(id, type) => openReportModal(id, type)}
                  onImageClick={(url) => setLightbox({ images: [url], index: 0 })}
                  delay={i * 0.1}
                />
              ))}
              
              {comments.length === 0 && (
                <div className="text-center py-24 opacity-20">
                  <MessageSquare size={48} className="mx-auto mb-4" />
                  <p className="font-serif italic text-xl">Silent traces... be the first to speak.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Photo Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/95 backdrop-blur-2xl"
              onClick={() => setLightbox(null)}
            />
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="relative z-10 max-w-6xl w-full h-[85vh] flex flex-col items-center justify-center gap-8"
            >
               <div className="relative w-full h-full flex items-center justify-center group/lightbox">
                 <AnimatePresence mode="wait">
                   <motion.img 
                     key={lightbox.images[lightbox.index]}
                     src={lightbox.images[lightbox.index]} 
                     initial={{ opacity: 0, scale: 0.9 }}
                     animate={{ opacity: 1, scale: 1 }}
                     exit={{ opacity: 0, scale: 0.9 }}
                     className="max-w-full max-h-full object-contain shadow-2xl rounded-2xl" 
                     alt="Enlarged view" 
                   />
                 </AnimatePresence>

                 {lightbox.images.length > 1 && (
                   <>
                     <button 
                       onClick={(e) => {
                         e.stopPropagation();
                         setLightbox(prev => prev ? {
                           ...prev,
                           index: (prev.index - 1 + prev.images.length) % prev.images.length
                         } : null);
                       }}
                       className="absolute left-4 p-4 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-md opacity-0 group-hover/lightbox:opacity-100 transition-all"
                     >
                       <ArrowLeft size={24} />
                     </button>
                     <button 
                       onClick={(e) => {
                         e.stopPropagation();
                         setLightbox(prev => prev ? {
                           ...prev,
                           index: (prev.index + 1) % prev.images.length
                         } : null);
                       }}
                       className="absolute right-4 p-4 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-md opacity-0 group-hover/lightbox:opacity-100 transition-all"
                     >
                       <ChevronRight size={24} />
                     </button>
                   </>
                 )}
               </div>

               <div className="flex items-center justify-between w-full">
                 {lightbox.images.length > 1 ? (
                   <div className="flex gap-2">
                     {lightbox.images.map((_, i) => (
                       <button 
                         key={i}
                         onClick={() => setLightbox(prev => prev ? {...prev, index: i} : null)}
                         className={`h-1.5 rounded-full transition-all ${i === lightbox.index ? 'w-10 bg-tunisian-red' : 'w-4 bg-white/20 hover:bg-white/40'}`}
                       />
                     ))}
                   </div>
                 ) : <div />}

                 <button 
                   onClick={() => setLightbox(null)}
                   className="bg-white/10 hover:bg-tunisian-red text-white py-3 px-8 rounded-2xl backdrop-blur-md font-black uppercase text-[10px] tracking-widest transition-all flex items-center gap-3 border border-white/10 shadow-xl"
                 >
                   <X size={18} /> Close Perspective
                 </button>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Modal (Copied logic from Community) */}
      <AnimatePresence>
        {isEditModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setIsEditModalOpen(false)}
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
                      <h2 className="text-4xl font-serif italic dark:text-white mb-2">Refine Your Story</h2>
                      <p className="text-deep-ink/40 dark:text-pearl-white/40 text-xs font-bold uppercase tracking-widest">Update your insights for the community</p>
                    </div>
                    <button onClick={() => setIsEditModalOpen(false)} className="p-4 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-all">
                       <X className="dark:text-white" />
                    </button>
                  </div>

                  <form onSubmit={handleUpdatePost} className="grid grid-cols-1 md:grid-cols-2 gap-12">
                     <div className="space-y-8">
                        <div className="space-y-2">
                           <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Topic Headline</label>
                           <input 
                             required
                             type="text" 
                             className="w-full bg-black/5 dark:bg-white/5 border-none rounded-[1.5rem] py-6 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20 font-medium"
                             value={editForm.title}
                             onChange={e => setEditForm({...editForm, title: e.target.value})}
                           />
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                           <div className="space-y-2">
                             <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Region</label>
                             <select 
                               required
                               className="w-full bg-black/5 dark:bg-white/5 border-none rounded-[1.5rem] py-6 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white appearance-none cursor-pointer"
                               value={editForm.cityId}
                               onChange={e => setEditForm({...editForm, cityId: e.target.value})}
                             >
                                <option value="" disabled>Select Location</option>
                                {cities.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                             </select>
                           </div>
                           <div className="space-y-2">
                             <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Categorization</label>
                             <input 
                               type="text" 
                               className="w-full bg-black/5 dark:bg-white/5 border-none rounded-[1.5rem] py-6 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20"
                               value={editForm.tags}
                               onChange={e => setEditForm({...editForm, tags: e.target.value})}
                             />
                           </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] uppercase font-black tracking-widest text-tunisian-red ml-4">Visual Evidence (Choose multiple)</label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                              {editForm.imageUrls.map((url, i) => (
                                <div key={i} className="h-32 rounded-[1rem] overflow-hidden relative shadow-lg border-2 border-white dark:border-neutral-700">
                                  <img src={url} className="w-full h-full object-cover" alt="Preview" />
                                  <button 
                                    type="button"
                                    onClick={() => setEditForm({...editForm, imageUrls: editForm.imageUrls.filter((_, idx) => idx !== i)})}
                                    className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-white p-1.5 rounded-lg hover:bg-tunisian-red transition-all"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ))}
                              {editForm.imageUrls.length < 5 && (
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
                                            setEditForm(prev => ({...prev, imageUrls: [...prev.imageUrls, reader.result as string].slice(0, 5)}));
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
                             className="w-full flex-grow bg-black/5 dark:bg-white/5 border-none rounded-[2rem] py-8 px-8 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white placeholder:text-deep-ink/20 resize-none text-lg font-light leading-relaxed"
                             value={editForm.content}
                             onChange={e => setEditForm({...editForm, content: e.target.value})}
                           />
                        </div>

                        <button 
                          disabled={isSubmitting || editForm.content.length < 20}
                          className="w-full btn-primary py-8 text-sm font-black uppercase tracking-[0.4em] flex items-center justify-center gap-4 shadow-3xl disabled:opacity-50 hover:gap-6 transition-all"
                        >
                           {isSubmitting ? <Loader2 className="animate-spin" /> : <Send size={24} />}
                           {isSubmitting ? 'Updating...' : 'Save Changes'}
                        </button>
                     </div>
                  </form>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Report Modal */}
      <AnimatePresence>
        {reporting && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
              onClick={() => setReporting(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-pearl-white dark:bg-neutral-800 w-full max-w-md rounded-[2.5rem] shadow-3xl relative z-10 overflow-hidden"
            >
               <div className="p-10">
                 <h3 className="text-2xl font-serif italic mb-2 dark:text-white">Flag Content</h3>
                 <p className="text-[10px] text-deep-ink/40 dark:text-white/40 uppercase font-black tracking-[0.2em] mb-6">
                   Reporting {reportingTarget?.type}: {reportingTarget?.id.substring(0, 8)}...
                 </p>
                 <form onSubmit={handleReport} className="space-y-6">
                    <textarea 
                      required
                      placeholder={`Why are you reporting this ${reportingTarget?.type}?`}
                      className="w-full bg-black/5 dark:bg-white/5 border-none rounded-2xl p-6 focus:ring-2 focus:ring-tunisian-red text-deep-ink dark:text-white"
                      value={reportReason}
                      onChange={e => setReportReason(e.target.value)}
                    />
                    <div className="flex gap-4">
                      <button 
                        type="button" 
                        onClick={() => setReporting(false)}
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
