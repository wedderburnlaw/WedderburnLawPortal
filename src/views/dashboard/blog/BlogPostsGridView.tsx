import React from 'react';
import { Edit2, Trash2, Send } from 'lucide-react';

interface BlogPostsGridViewProps {
  posts: any[];
  onOpenEditor: (post?: any) => void;
  onDelete: (id: string) => void;
  onBlast: (post: any) => void;
}

export function BlogPostsGridView({
  posts,
  onOpenEditor,
  onDelete,
  onBlast,
}: BlogPostsGridViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {posts.map(post => (
        <div key={post.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden flex flex-col">
          {post.coverImage && (
            <div className="h-32 overflow-hidden">
              <img src={post.coverImage} className="w-full h-full object-cover" alt="Cover" />
            </div>
          )}
          <div className="p-6 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className={`px-2 py-1 text-xs rounded-full uppercase tracking-wider font-bold ${
                post.status === 'published' ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'
              }`}>
                {post.status}
              </span>
              <span className="text-xs text-surface-400">{post.createdAt?.toDate ? post.createdAt.toDate().toLocaleDateString() : ''}</span>
            </div>
            <h3 className="font-bold text-lg mb-2">{post.title}</h3>
            <p className="text-surface-400 text-sm line-clamp-2 mb-4 flex-1">{post.excerpt}</p>
            
            <div className="flex items-center justify-between mt-auto pt-4 border-t border-surface-800">
              <div className="flex gap-2">
                <button onClick={() => onOpenEditor(post)} className="p-2 bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white rounded-lg transition-colors">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => onDelete(post.id)} className="p-2 bg-surface-800 hover:bg-red-500/20 text-surface-300 hover:text-red-400 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {post.status === 'published' && (
                <button 
                  onClick={() => onBlast(post)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg transition-colors text-sm font-medium"
                >
                  <Send className="w-3.5 h-3.5" /> Email Blast
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
