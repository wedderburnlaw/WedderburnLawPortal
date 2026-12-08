import React, { useState, useEffect, useRef } from 'react';
import { collection, query, orderBy, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../utils/firebase';
import { Edit2, Trash2, Plus, X, Image as ImageIcon, CheckCircle, Clock, Send } from 'lucide-react';
import { siteConfig } from '../../siteConfig';
import { BlogPostsGridView } from '../../views/dashboard/blog/BlogPostsGridView';

export function BlogModule() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isEditing, setIsEditing] = useState(false);
  const [currentPost, setCurrentPost] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('draft');
  const [author, setAuthor] = useState('');
  const [readTime, setReadTime] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const q = query(collection(db, 'blog_posts'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setPosts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error("Error fetching posts:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const storageRef = ref(storage, `blog/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setCoverImage(url);
    } catch (err) {
      console.error("Error uploading image:", err);
      alert("Failed to upload image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const postData = {
        title,
        slug: slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
        content,
        excerpt,
        coverImage,
        category,
        status,
        author,
        readTime,
        updatedAt: serverTimestamp()
      };

      if (currentPost?.id) {
        await updateDoc(doc(db, 'blog_posts', currentPost.id), postData);
      } else {
        await addDoc(collection(db, 'blog_posts'), {
          ...postData,
          createdAt: serverTimestamp()
        });
      }
      
      setIsEditing(false);
      fetchPosts();
    } catch (err) {
      console.error("Error saving post:", err);
      alert("Failed to save post.");
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this post?")) {
      try {
        await deleteDoc(doc(db, 'blog_posts', id));
        fetchPosts();
      } catch (err) {
        console.error("Error deleting post:", err);
      }
    }
  };

  const openEditor = (post: any = null) => {
    if (post) {
      setCurrentPost(post);
      setTitle(post.title || '');
      setSlug(post.slug || '');
      setContent(post.content || '');
      setExcerpt(post.excerpt || '');
      setCoverImage(post.coverImage || '');
      setCategory(post.category || '');
      setStatus(post.status || 'draft');
      setAuthor(post.author || '');
      setReadTime(post.readTime || '');
    } else {
      setCurrentPost(null);
      setTitle('');
      setSlug('');
      setContent('');
      setExcerpt('');
      setCoverImage('');
      setCategory('');
      setStatus('draft');
      setAuthor('');
      setReadTime('');
    }
    setIsEditing(true);
  };

  const handleBlast = async (post: any) => {
    if (window.confirm(`Are you sure you want to email all subscribers about "${post.title}"?`)) {
      try {
        // Fetch subscribers first
        const q = query(collection(db, 'subscribers'));
        const snap = await getDocs(q);
        const emails = snap.docs.map(d => d.data().email);
        
        if (emails.length === 0) {
          alert("No subscribers found to blast.");
          return;
        }

        const response = await fetch('/api/email-blast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: `New Post: ${post.title}`,
            message: `${post.excerpt || 'Read our latest blog post!'}\n\nRead more at: ${siteConfig.websiteUrl}/blog/${post.slug || post.id}`,
            emails
          })
        });
        
        if (response.ok) {
          alert("Email blast sent successfully!");
        } else {
          const err = await response.json();
          alert(`Failed to send blast: ${err.error}`);
        }
      } catch (error) {
        console.error("Error sending blast:", error);
        alert("Failed to send blast.");
      }
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-surface-400">Loading blog posts...</div>;
  }

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-8 custom-scrollbar space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-surface-100">Blog Management</h2>
          <p className="text-surface-400">Create, edit, and blast blog posts to your subscribers.</p>
        </div>
        <button
          onClick={() => openEditor()}
          className="flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white px-4 py-2 rounded-xl transition-colors"
        >
          <Plus className="w-5 h-5" /> New Post
        </button>
      </div>

      <BlogPostsGridView
        posts={posts}
        onOpenEditor={openEditor}
        onDelete={handleDelete}
        onBlast={handleBlast}
      />

      {isEditing && (
        <div className="fixed inset-0 bg-surface-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-6 md:p-12 pb-28 md:pb-12 overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 md:p-8 max-w-4xl w-full my-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">{currentPost ? 'Edit Post' : 'New Post'}</h2>
              <button onClick={() => setIsEditing(false)} className="text-surface-400 hover:text-surface-100">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Title</label>
                  <input type="text" required value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Slug (URL)</label>
                  <input type="text" value={slug} onChange={e => setSlug(e.target.value)} placeholder="auto-generated" className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Category</label>
                  <input type="text" value={category} onChange={e => setCategory(e.target.value)} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Author</label>
                  <input type="text" value={author} onChange={e => setAuthor(e.target.value)} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Read Time (minutes)</label>
                  <input type="number" value={readTime} onChange={e => setReadTime(e.target.value)} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value)} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500">
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Cover Image</label>
                <div className="flex items-center gap-4">
                  {coverImage && (
                    <img src={coverImage} alt="Cover" className="w-20 h-20 rounded-lg object-cover bg-surface-800" />
                  )}
                  <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadingImage} className="flex items-center gap-2 px-4 py-2.5 bg-surface-800 hover:bg-surface-700 rounded-xl transition-colors text-sm">
                    <ImageIcon className="w-4 h-4" /> {uploadingImage ? 'Uploading...' : 'Upload Image'}
                  </button>
                  <input type="text" value={coverImage} onChange={e => setCoverImage(e.target.value)} placeholder="Or paste image URL" className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-surface-100 focus:outline-none focus:border-primary-500 text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Excerpt (Short Description)</label>
                <textarea value={excerpt} onChange={e => setExcerpt(e.target.value)} rows={2} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2 text-surface-100 focus:outline-none focus:border-primary-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Content (HTML supported)</label>
                <textarea required value={content} onChange={e => setContent(e.target.value)} rows={12} className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-4 text-surface-100 focus:outline-none focus:border-primary-500 font-mono text-sm" />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-surface-800">
                <button type="button" onClick={() => setIsEditing(false)} className="px-6 py-2.5 bg-surface-800 hover:bg-surface-700 rounded-xl transition-colors font-medium">Cancel</button>
                <button type="submit" className="flex items-center gap-2 px-6 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-900 rounded-xl transition-colors font-bold">
                  <CheckCircle className="w-5 h-5" /> Save Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
