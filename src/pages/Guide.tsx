import { motion } from 'motion/react';
import { MapPin, Info, ArrowRight, Camera, Utensils, Landmark, Heart, ThumbsUp } from 'lucide-react';
import { cities } from '../data/cities';
import { Link } from 'react-router-dom';

export default function Guide() {
  return (
    <div className="pb-24 dark:bg-neutral-900 bg-pearl-white">
      {/* Header */}
      <section className="bg-deep-ink text-white py-32 px-4 text-center relative overflow-hidden">
        <div className="relative z-10">
          <motion.h1 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-6xl sm:text-8xl md:text-9xl mb-8 font-serif italic"
          >
            Destinations
          </motion.h1>
          <p className="text-white/60 max-w-2xl mx-auto font-light leading-relaxed tracking-widest text-sm uppercase">
            Explore the mosaic of Tunisia: From the Roman ruins of the North to the infinite dunes of the Great South.
          </p>
        </div>
        <div className="absolute top-0 left-0 w-full h-full bg-[url('https://images.unsplash.com/photo-1549488344-cbb6c34ce08b?q=80&w=2000')] opacity-10 bg-cover bg-center" />
      </section>

      {/* Grid */}
      <section className="max-w-7xl mx-auto px-4 -mt-16 relative z-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {cities.map((city, i) => (
            <motion.div
              key={city.id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              viewport={{ once: true }}
              className="group"
            >
              <Link to={`/guide/${city.id}`} className="block h-full cursor-pointer">
                <div className="bg-white dark:bg-neutral-800 rounded-[3rem] overflow-hidden shadow-2xl flex flex-col md:flex-row h-full border border-deep-ink/5 dark:border-white/5 group-hover:shadow-3xl transition-all duration-500 hover:-translate-y-2">
                  <div className="md:w-1/2 relative overflow-hidden h-72 md:h-auto">
                    <img 
                      src={city.image} 
                      alt={city.name} 
                      className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/20 to-transparent" />
                  </div>
                  <div className="md:w-1/2 p-8 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] uppercase tracking-[0.2em] text-tunisian-red font-black">
                          {city.vibe}
                        </span>
                        <div className="flex items-center gap-3 text-deep-ink/30 dark:text-pearl-white/30">
                           <div className="flex items-center gap-1 text-[10px] font-bold">
                             <Heart size={10} className={city.likes > 0 ? "fill-tunisian-red text-tunisian-red" : ""} /> {city.likes}
                           </div>
                           <div className="flex items-center gap-1 text-[10px] font-bold">
                             <MapPin size={10} /> {city.population}
                           </div>
                        </div>
                      </div>
                      <h2 className="text-3xl font-bold mb-4 dark:text-pearl-white group-hover:text-tunisian-red transition-colors">{city.name}</h2>
                      <p className="text-deep-ink/60 dark:text-pearl-white/60 leading-relaxed mb-6 font-light text-sm italic">
                        {city.title}
                      </p>
                      
                      <div className="flex flex-wrap gap-2 mb-8">
                        {city.highlights.slice(0, 3).map(h => (
                          <span key={h} className="text-[10px] uppercase tracking-tighter bg-pearl-white dark:bg-neutral-700 px-3 py-1 rounded-full border border-deep-ink/5 dark:border-white/5">
                            {h}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-6 border-t border-deep-ink/5">
                       <div className="flex -space-x-2">
                          {[Camera, Utensils, Landmark].map((Icon, idx) => (
                            <div key={idx} className="w-8 h-8 rounded-full bg-pearl-white dark:bg-neutral-600 border border-deep-ink/10 flex items-center justify-center text-deep-ink/50 dark:text-white/20">
                              <Icon size={12} />
                            </div>
                          ))}
                       </div>
                       <span className="flex items-center gap-2 text-tunisian-red text-[10px] uppercase tracking-[0.2em] font-bold group-hover:gap-4 transition-all">
                          Enter <ArrowRight size={14} />
                       </span>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
