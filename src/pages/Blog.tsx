import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { Link } from 'react-router-dom';
import { Calendar, ArrowRight, User } from 'lucide-react';

export function Blog() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const q = query(
          collection(db, 'blog_posts'),
          where('status', '==', 'published'),
          orderBy('createdAt', 'desc')
        );
        const snap = await getDocs(q);
        setPosts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (err) {
        console.error("Error fetching blog posts:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, []);

  return (
    <main className="min-h-screen bg-surface-950 pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <h1 className="text-4xl md:text-5xl font-display font-bold text-surface-50 mb-6">
            Insights & Updates
          </h1>
          <p className="text-surface-400 text-lg">
            Stay up to date with our latest news, technical deep-dives, and creative insights.
          </p>
        </motion.div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20 bg-surface-900 border border-surface-800 rounded-3xl">
            <p className="text-surface-400">No blog posts found. Check back later!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {posts.map((post, index) => (
              <motion.article 
                key={post.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden group hover:border-primary-500/30 transition-colors flex flex-col"
              >
                {post.coverImage && (
                  <Link to={`/blog/${post.slug || post.id}`} className="block h-48 overflow-hidden">
                    <img 
                      src={post.coverImage} 
                      alt={post.title} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </Link>
                )}
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center gap-4 text-xs text-surface-400 mb-4">
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {post.createdAt?.toDate().toLocaleDateString()}</span>
                    {post.author && <span className="flex items-center gap-1"><User className="w-3 h-3" /> {post.author}</span>}
                  </div>
                  <Link to={`/blog/${post.slug || post.id}`}>
                    <h2 className="text-xl font-bold text-surface-100 mb-3 group-hover:text-primary-400 transition-colors line-clamp-2">
                      {post.title}
                    </h2>
                  </Link>
                  <p className="text-surface-400 mb-6 line-clamp-3 text-sm flex-1">
                    {post.excerpt || post.content?.substring(0, 150).replace(/<[^>]+>/g, '') + '...'}
                  </p>
                  <Link 
                    to={`/blog/${post.slug || post.id}`}
                    className="inline-flex items-center gap-2 text-primary-500 font-medium hover:text-primary-400 transition-colors"
                  >
                    Read More <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
