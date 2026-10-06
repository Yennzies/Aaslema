import { createClient, User } from '@supabase/supabase-js';
import { useState, useEffect } from 'react';

// Publishable keys — safe to ship to the browser (data access is guarded by RLS).
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://ppgcxxerezykivzfdktx.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_FLXdNVj_lOguES5OUxm1Yw_eIaBugbI';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export type { User };

/** React hook exposing the current auth state. */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return { user, authLoading };
}

export interface Profile {
  id: string;
  full_name: string;
  bio: string;
  nationality: string | null;
  avatar_url: string | null;
  visited_cities: string[];
  achievements: string[];
  created_at: string;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) {
    console.error('Error fetching profile:', error.message);
    return null;
  }
  return data;
}

/**
 * Uploads an image (data-URL or Blob) to the public `images` bucket under the
 * user's folder and returns its public URL. Pass-through for existing https URLs.
 */
export async function uploadImage(source: string | Blob, userId: string, prefix = 'img'): Promise<string> {
  if (typeof source === 'string') {
    if (!source.startsWith('data:')) return source; // already a hosted URL
    source = await (await fetch(source)).blob();
  }
  const blob = source as Blob;
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from('images').upload(path, blob, {
    contentType: blob.type || 'image/jpeg',
    upsert: false,
  });
  if (error) throw new Error(`Image upload failed: ${error.message}`);
  return supabase.storage.from('images').getPublicUrl(path).data.publicUrl;
}

/** Shared shape used by the community pages. */
export interface Post {
  id: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  userNationality?: string | null;
  cityId: string;
  cityName: string;
  title: string;
  content: string;
  imageUrls: string[];
  likes: number;
  comments: number;
  tags: string[];
  createdAt: Date | null;
}

export const POST_SELECT = '*, author:profiles!posts_user_id_fkey(full_name, avatar_url, nationality)';

export function mapPost(row: any): Post {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.author?.full_name || 'Nomad',
    userAvatarUrl: row.author?.avatar_url || null,
    userNationality: row.author?.nationality || null,
    cityId: row.city_id,
    cityName: row.city_name,
    title: row.title,
    content: row.content,
    imageUrls: row.image_urls || [],
    likes: row.likes_count ?? 0,
    comments: row.comments_count ?? 0,
    tags: row.tags || [],
    createdAt: row.created_at ? new Date(row.created_at) : null,
  };
}

export interface CommentItem {
  id: string;
  parentId: string | null;
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  content: string;
  imageUrl?: string | null;
  likes: number;
  createdAt: Date | null;
}

export function mapComment(row: any): CommentItem {
  return {
    id: row.id,
    parentId: row.parent_id ?? null,
    userId: row.user_id,
    userName: row.author?.full_name || 'Nomad',
    userAvatarUrl: row.author?.avatar_url || null,
    content: row.content,
    imageUrl: row.image_url || null,
    likes: row.likes_count ?? 0,
    createdAt: row.created_at ? new Date(row.created_at) : null,
  };
}
