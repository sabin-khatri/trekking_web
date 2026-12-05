import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/common/SEO';
import { apiRequest } from '../services/api';

export default function Blog() {
  const [posts, setPosts] = useState([]); const [error, setError] = useState('');
  useEffect(() => { apiRequest('/blog').then((data) => setPosts(data.posts || [])).catch((e) => setError(e.message)); }, []);
  return <main className="mx-auto min-h-[70vh] max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pt-32"><SEO title="Nepal Trekking Guides | Apex Himalaya" /><h1 className="text-3xl sm:text-4xl font-bold">Trekking guides</h1><p className="mt-2 text-slate-600">Practical notes for planning a safe, memorable trek in Nepal.</p>{error && <p role="alert" className="mt-6 text-rose-700">{error}</p>}<div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{posts.map((post) => <article key={post._id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{post.cover_image_url && <img src={post.cover_image_url} alt="" loading="lazy" className="h-48 w-full object-cover" />}<div className="p-5"><p className="text-xs text-slate-500">{new Date(post.published_at).toLocaleDateString()}</p><h2 className="mt-2 text-xl font-bold">{post.title}</h2><p className="mt-2 text-sm text-slate-600">{post.excerpt}</p><Link className="mt-4 inline-block font-semibold text-emerald-800 underline" to={`/blog/${post.slug}`}>Read guide</Link></div></article>)}</div>{!error && posts.length === 0 && <p className="mt-8 text-slate-600">New guides are coming soon.</p>}</main>;
}
