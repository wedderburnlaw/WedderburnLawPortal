import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { Calendar, User, ArrowLeft, Clock } from 'lucide-react';

export function BlogPost() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPost = async () => {
      if (!id) return;
      try {
        // Try getting by slug first
        const q = query(collection(db, 'blog_posts'), where('slug', '==', id));
        const snap = await getDocs(q);
        
        if (!snap.empty) {
          setPost({ id: snap.docs[0].id, ...snap.docs[0].data() });
        } else {
          // Fallback to getting by ID
          const docRef = doc(db, 'blog_posts', id);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setPost({ id: docSnap.id, ...docSnap.data() });
          } else {
            navigate('/blog');
          }
        }
      } catch (err) {
        console.error("Error fetching blog post:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPost();
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 pt-32 pb-20 flex justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!post) return null;

  return (
    <main className="min-h-screen bg-surface-950 pt-24 pb-20">
      <article className="max-w-4xl mx-auto px-6">
        <Link 
          to="/blog"
          className="inline-flex items-center gap-2 text-surface-400 hover:text-primary-400 font-medium mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Blog
        </Link>
        
        <header className="mb-12">
          {post.category && (
            <span className="text-primary-500 font-medium uppercase tracking-wider text-sm mb-4 block">
              {post.category}
            </span>
          )}
          <h1 className="text-4xl md:text-6xl font-display font-bold text-surface-50 mb-6 leading-tight">
            {post.title}
          </h1>
          
          <div className="flex flex-wrap items-center gap-6 text-surface-400">
            {post.author && (
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-primary-500" />
                <span>{post.author}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary-500" />
              <span>{post.createdAt?.toDate().toLocaleDateString()}</span>
            </div>
            {post.readTime && (
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary-500" />
                <span>{post.readTime} min read</span>
              </div>
            )}
          </div>
        </header>

        {post.coverImage && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full h-64 md:h-[500px] rounded-3xl overflow-hidden mb-12 shadow-2xl border border-surface-800"
          >
            <img src={post.coverImage} alt={post.title} className="w-full h-full object-cover" />
          </motion.div>
        )}

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="prose prose-invert prose-primary max-w-none prose-lg"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />
      </article>
    </main>
  );
}
