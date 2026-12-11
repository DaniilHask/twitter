import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { PostCard, type PostItem } from '../components/PostCard';

export function LikedPage() {
  const [posts, setPosts] = useState<PostItem[]>([]);

  useEffect(() => {
    api.get('/posts/liked').then(({ data }) => setPosts(data.items));
  }, []);

  return (
    <div>
      <header className="sticky top-0 bg-black/80 backdrop-blur border-b border-zinc-800 px-4 py-3 font-bold text-xl">
        Favorites
      </header>
      {posts.length === 0 ? (
        <p className="p-8 text-center text-zinc-500">You haven't liked any posts yet.</p>
      ) : (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onUpdate={(updated) => {
              if (!updated.isLiked) {
                setPosts((prev) => prev.filter((p) => p.id !== updated.id));
              }
            }}
            onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
          />
        ))
      )}
    </div>
  );
}