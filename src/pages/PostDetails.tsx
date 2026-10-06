import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  MessageSquare,
  Heart,
  Share2,
  User,
  Send,
  Loader2,
  MoreVertical,
  X,
  Plus,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Clock
} from 'lucide-react';
import imageCompression from 'browser-image-compression';
import { cities } from '../data/cities';
import { supabase, useAuth, uploadImage, mapPost, mapComment, POST_SELECT, Post, CommentItem, User as AuthUser } from '../lib/supabase';
import { useToast } from '../components/Toast';

const COMMENT_SELECT = '*, author:profiles!comments_user_id_fkey(full_name, avatar_url)';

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

function ReplyItem({ reply, isLiked, onLike, onReport, onImageClick, delay }: {
  reply: CommentItem,
  isLiked: boolean,
  onLike: (comment: CommentItem) => void,
  onReport: (id: string) => void,
  onImageClick: (url: string) => void,
  delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay }}
      className="flex gap-4 p-4 rounded-3xl bg-black/5 dark:bg-white/5 relative"
    >
        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0">
        <img
          src={reply.userAvatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(reply.userName)}&background=EB2D3B&color=fff`}
          alt={reply.userName}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex-grow">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <h6 className="text-sm font-bold dark:text-white">{reply.userName}</h6>
            <span className="text-[8px] uppercase font-bold text-deep-ink/20 dark:text-white/10">
              {reply.createdAt?.toLocaleDateString() || 'Just now'}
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
          onClick={() => onLike(reply)}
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
  const { user } = useAuth();
  const { showToast } = useToast();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likedComments, setLikedComments] = useState<Set<string>>(new Set());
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

  const isOwner = (uid: string) => user?.id === uid;

  const fetchPost = useCallback(async () => {
    if (!postId) return;
    const { data, error } = await supabase.from('posts').select(POST_SELECT).eq('id', postId).maybeSingle();
    if (error) console.error('Error fetching post:', error.message);
    if (!data) {
      navigate('/community');
      return;
    }
    setPost(mapPost(data));
    setLoading(false);
  }, [postId, navigate]);

  const fetchComments = useCallback(async () => {
    if (!postId) return;
    const { data, error } = await supabase
      .from('comments')
      .select(COMMENT_SELECT)
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    if (error) {
      console.error('Error fetching comments:', error.message);
      return;
    }
    setComments((data || []).map(mapComment));
  }, [postId]);

  useEffect(() => {
    setLoading(true);
    fetchPost();
    fetchComments();
  }, [fetchPost, fetchComments]);

  // Like states (post + all comments) in two queries — re-runs when auth resolves
  useEffect(() => {
    if (!user || !postId) {
      setIsLiked(false);
      setLikedComments(new Set());
      return;
    }
    let cancelled = false;
    supabase.from('post_likes').select('post_id').eq('post_id', postId).eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (!cancelled) setIsLiked(!!data); });
    if (comments.length > 0) {
      supabase.from('comment_likes').select('comment_id').eq('user_id', user.id).in('comment_id', comments.map(c => c.id))
        .then(({ data }) => { if (!cancelled) setLikedComments(new Set((data || []).map(r => r.comment_id))); });
    }
    return () => { cancelled = true; };
  }, [user, postId, comments]);

  // Author info + related posts
  useEffect(() => {
    if (!post) return;
    let cancelled = false;

    (async () => {
      const [{ data: profile }, { count }] = await Promise.all([
        supabase.from('profiles').select('nationality').eq('id', post.userId).maybeSingle(),
        supabase.from('posts').select('*', { count: 'exact', head: true }).eq('user_id', post.userId)
      ]);
      if (!cancelled) {
        setAuthorInfo({ nationality: profile?.nationality || undefined, postCount: count || 1 });
      }
    })();

    (async () => {
      const { data: cityRows } = await supabase
        .from('posts').select(POST_SELECT)
        .eq('city_id', post.cityId).neq('id', post.id).limit(20);
      let related = (cityRows || []).map(mapPost);

      if (related.length < 4 && post.tags.length > 0) {
        const { data: tagRows } = await supabase
          .from('posts').select(POST_SELECT)
          .overlaps('tags', post.tags.slice(0, 10)).neq('id', post.id).limit(20);
        const tagPosts = (tagRows || []).map(mapPost).filter(p => !related.find(ep => ep.id === p.id));
        related = [...related, ...tagPosts];
      }

      if (!cancelled) {
        setRelatedPosts(related.sort((a, b) => (b.likes || 0) - (a.likes || 0)).slice(0, 4));
      }
    })();

    return () => { cancelled = true; };
  }, [post?.id]);

  const handleLike = async () => {
    if (!user || !postId || !post) {
      if (!user) showToast('Sign in required', 'Please sign in to like posts!', 'info');
      return;
    }
    const wasLiked = isLiked;
    setIsLiked(!wasLiked);
    setPost(prev => prev ? { ...prev, likes: prev.likes + (wasLiked ? -1 : 1) } : prev);
    const { error } = wasLiked
      ? await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', user.id)
      : await supabase.from('post_likes').insert({ post_id: postId, user_id: user.id });
    if (error) {
      console.error('Like error:', error.message);
      fetchPost();
    }
  };

  const handleCommentLike = async (comment: CommentItem) => {
    if (!user) {
      showToast('Sign in required', 'Please sign in to like comments!', 'info');
      return;
    }
    const wasLiked = likedComments.has(comment.id);
    setLikedComments(prev => {
      const next = new Set(prev);
      wasLiked ? next.delete(comment.id) : next.add(comment.id);
      return next;
    });
    setComments(prev => prev.map(c => c.id === comment.id ? { ...c, likes: c.likes + (wasLiked ? -1 : 1) } : c));
    const { error } = wasLiked
      ? await supabase.from('comment_likes').delete().eq('comment_id', comment.id).eq('user_id', user.id)
      : await supabase.from('comment_likes').insert({ comment_id: comment.id, user_id: user.id });
    if (error) {
      console.error('Comment like error:', error.message);
      fetchComments();
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !postId || !reportReason.trim() || !reportingTarget) return;

    const { error } = await supabase.from('reports').insert({
      target_id: reportingTarget.id,
      target_type: reportingTarget.type,
      post_id: postId,
      reporter_id: user.id,
      reason: reportReason
    });
    if (error) {
      console.error('Report error:', error.message);
      showToast('Report failed', error.message, 'info');
      return;
    }
    setReporting(false);
    setReportingTarget(null);
    setReportReason('');
    showToast('Report received', 'Flagged for moderation. Thank you.', 'success');
  };

  const openReportModal = (id: string, type: 'post' | 'comment' | 'reply') => {
    setReportingTarget({ id, type });
    setReporting(true);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !postId || !commentText.trim()) return;

    setIsSubmitting(true);
    try {
      const imageUrl = commentImage ? await uploadImage(commentImage, user.id, 'comment') : null;
      const { error } = await supabase.from('comments').insert({
        post_id: postId,
        user_id: user.id,
        content: commentText.trim(),
        image_url: imageUrl
      });
      if (error) throw error;
      setCommentText('');
      setCommentImage(null);
      setPost(prev => prev ? { ...prev, comments: prev.comments + 1 } : prev);
      fetchComments();
    } catch (error: any) {
      console.error('Comment error:', error.message || error);
      showToast('Comment failed', error.message || 'Could not post your comment.', 'info');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddReply = async (parentId: string, content: string, image: string | null): Promise<boolean> => {
    if (!user || !postId) return false;
    try {
      const imageUrl = image ? await uploadImage(image, user.id, 'reply') : null;
      const { error } = await supabase.from('comments').insert({
        post_id: postId,
        parent_id: parentId,
        user_id: user.id,
        content,
        image_url: imageUrl
      });
      if (error) throw error;
      setPost(prev => prev ? { ...prev, comments: prev.comments + 1 } : prev);
      fetchComments();
      return true;
    } catch (e: any) {
      console.error('Reply error:', e.message || e);
      return false;
    }
  };

  const handleUpdatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !postId || !post) return;
    setIsSubmitting(true);
    try {
      const imageUrls = await Promise.all(editForm.imageUrls.map(url => uploadImage(url, user.id, 'post')));
      const cityName = cities.find(c => c.id === editForm.cityId)?.name || post.cityName;
      const { error } = await supabase.from('posts').update({
        title: editForm.title,
        content: editForm.content,
        city_id: editForm.cityId,
        city_name: cityName,
        tags: editForm.tags.split(',').map(t => t.trim()).filter(t => t !== ''),
        image_urls: imageUrls
      }).eq('id', postId);
      if (error) throw error;
      setIsEditModalOpen(false);
      fetchPost();
    } catch (e: any) {
      console.error('Update error:', e.message || e);
      showToast('Update failed', e.message || 'Could not save changes.', 'info');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = () => {
    if (!post) return;
    setEditForm({
      title: post.title,
      content: post.content,
      cityId: post.cityId,
      tags: post.tags.join(', '),
      imageUrls: post.imageUrls || []
    });
    setIsEditModalOpen(true);
  };

  const handleShare = async () => {
    if (!post) return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url });
        return;
      } catch { /* user cancelled — fall through to clipboard */ }
    }
    navigator.clipboard.writeText(url);
    showToast('Link copied', 'Post link copied to your clipboard.', 'success');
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

  const topComments = comments
    .filter(c => !c.parentId)
    .sort((a, b) => sortBy === 'recent'
      ? (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
      : (b.likes || 0) - (a.likes || 0));
  const repliesByParent = new Map<string, CommentItem[]>();
  comments.filter(c => c.parentId).forEach(c => {
    const list = repliesByParent.get(c.parentId!) || [];
    list.push(c);
    repliesByParent.set(c.parentId!, list);
  });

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
                    src={post.userAvatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.userName)}&background=EB2D3B&color=fff`}
                    alt={post.userName}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                </div>
                <div>
                  <h4 className="font-bold text-xl dark:text-off-white group-hover:text-tunisian-red transition-colors">{post.userName}</h4>
                  <div className="flex items-center gap-3 text-[10px] uppercase font-black tracking-widest text-deep-ink/30 dark:text-white/20">
                     <span className="text-tunisian-red">{post.cityName}</span>
                     <div className="w-1 h-1 bg-tunisian-red rounded-full" />
                     <span>{post.createdAt?.toLocaleDateString() || 'Just now'}</span>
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
                  title="Report post"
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
            {post.imageUrls.length > 0 && (
              <div className="mb-10 rounded-[3rem] overflow-hidden shadow-2xl aspect-video bg-pearl-white dark:bg-neutral-800 relative group">
                <PostImageSlider images={post.imageUrls} onImageClick={(url) => {
                  const idx = post.imageUrls.indexOf(url);
                  setLightbox({ images: post.imageUrls, index: Math.max(0, idx) });
                }} />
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
                <button
                  onClick={handleShare}
                  className="w-12 h-12 flex items-center justify-center bg-pearl-white dark:bg-neutral-700 rounded-2xl border border-deep-ink/5 text-deep-ink/20 dark:text-white/10 hover:text-tunisian-red transition-colors"
                  title="Share post"
                >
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
                  src={post.userAvatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(post.userName)}&background=EB2D3B&color=fff`}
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
                        src={p.userAvatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(p.userName)}&background=EB2D3B&color=fff`}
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
                                  const options = { maxSizeMB: 0.4, maxWidthOrHeight: 1600, useWebWorker: true };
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
              {topComments.map((comment, i) => (
                <CommentCard
                  key={comment.id}
                  comment={comment}
                  replies={repliesByParent.get(comment.id) || []}
                  likedComments={likedComments}
                  user={user}
                  delay={i * 0.1}
                  onLike={handleCommentLike}
                  onReport={(id, type) => openReportModal(id, type)}
                  onImageClick={(url) => setLightbox({ images: [url], index: 0 })}
                  onSubmitReply={handleAddReply}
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

      {/* Edit Modal */}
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
                                        maxSizeMB: 0.4,
                                        maxWidthOrHeight: 1600,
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

function CommentCard({
  comment,
  replies,
  likedComments,
  user,
  delay,
  onLike,
  onReport,
  onImageClick,
  onSubmitReply
}: {
  comment: CommentItem,
  replies: CommentItem[],
  likedComments: Set<string>,
  user: AuthUser | null,
  delay: number,
  onLike: (comment: CommentItem) => void,
  onReport: (id: string, type: 'comment' | 'reply') => void,
  onImageClick: (url: string) => void,
  onSubmitReply: (parentId: string, content: string, image: string | null) => Promise<boolean>
}) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyImage, setReplyImage] = useState<string | null>(null);
  const [submittingReply, setSubmittingReply] = useState(false);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !replyText.trim()) return;
    setSubmittingReply(true);
    const ok = await onSubmitReply(comment.id, replyText.trim(), replyImage);
    setSubmittingReply(false);
    if (ok) {
      setReplyText('');
      setReplyImage(null);
      setShowReplyForm(false);
    }
  };

  const isLiked = likedComments.has(comment.id);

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
            src={comment.userAvatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(comment.userName)}&background=EB2D3B&color=fff`}
            alt={comment.userName}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-grow">
          <div className="flex items-center justify-between mb-2">
            <h5 className="font-bold dark:text-off-white">{comment.userName}</h5>
            <div className="flex items-center gap-3">
              <span className="text-[10px] uppercase font-black tracking-widest text-deep-ink/20 dark:text-white/10">
                {comment.createdAt?.toLocaleDateString() || 'Just now'}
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
              onClick={() => onLike(comment)}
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
                        const options = { maxSizeMB: 0.4, maxWidthOrHeight: 1600, useWebWorker: true };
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
              isLiked={likedComments.has(reply.id)}
              onLike={onLike}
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
