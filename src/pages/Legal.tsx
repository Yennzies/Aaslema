import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Scale, ShieldCheck } from 'lucide-react';

export default function Legal() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === '#privacy') {
      document.getElementById('privacy')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  return (
    <div className="min-h-screen bg-pearl-white dark:bg-neutral-900 pb-24">
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-16">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="flex items-center gap-4 text-tunisian-red">
            <Scale size={28} />
            <span className="text-xs uppercase font-bold tracking-[0.4em]">Legal Mentions</span>
          </div>
          <h1 className="text-5xl font-serif italic dark:text-white">Terms of Service</h1>
          <div className="space-y-4 text-deep-ink/60 dark:text-pearl-white/60 leading-relaxed font-light">
            <p>
              Aaslema is a community travel guide for backpackers and bikepackers exploring Tunisia.
              Content shared on the community forum (posts, comments, photos) belongs to its authors,
              who grant Aaslema a license to display it on the platform.
            </p>
            <p>
              Itineraries produced by the AI Planner are generated suggestions, not professional travel
              advice. Always verify transport schedules, safety conditions, and entry requirements with
              official sources before traveling.
            </p>
            <p>
              We reserve the right to remove content reported as abusive, misleading, or unlawful.
              Contact: <a href="mailto:nomadshostel.tunisie@gmail.com" className="text-tunisian-red hover:underline">nomadshostel.tunisie@gmail.com</a>
            </p>
          </div>
        </motion.section>

        <section id="privacy" className="space-y-6 pt-8 border-t border-deep-ink/5 dark:border-white/5">
          <div className="flex items-center gap-4 text-tunisian-red">
            <ShieldCheck size={28} />
            <span className="text-xs uppercase font-bold tracking-[0.4em]">Privacy</span>
          </div>
          <h2 className="text-4xl font-serif italic dark:text-white">Privacy Policy</h2>
          <div className="space-y-4 text-deep-ink/60 dark:text-pearl-white/60 leading-relaxed font-light">
            <p>
              When you sign in, we store your name, email, and profile photo to power your account.
              Content you publish (posts, comments, moments, achievements) is visible to other visitors.
              Saved AI itineraries are private to your account.
            </p>
            <p>
              We do not sell your data. Authentication and data storage are provided by Supabase;
              AI itinerary generation is powered by Google Gemini. You can request deletion of your
              account and data at any time by contacting us.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
