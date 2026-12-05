import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SEO from '../components/common/SEO';
import { apiRequest } from '../services/api';

export default function BlogPost() {
  const { slug } = useParams(); const [post, setPost] = useState(null); const [error, setError] = useState('');
  useEffect(() => { apiRequest(`/blog/${encodeURIComponent(slug)}`).then(setPost).catch((e) => setError(e.message)); }, [slug]);
  if (error) return <main className="mx-auto min-h-[70vh] max-w-3xl px-4 pb-16 pt-28 sm:pt-32"><p role="alert">{error}</p><Link to="/blog" className="text-emerald-800 underline">All guides</Link></main>;
  if (!post) return <main className="min-h-[70vh] px-4 pb-16 pt-28 text-center sm:pt-32">Loading guide…</main>;
  return <main className="mx-auto min-h-[70vh] max-w-3xl px-4 pb-16 pt-28 sm:px-6 sm:pt-32"><SEO title={post.seo_title || post.title} description={post.seo_description || post.excerpt} /><Link to="/blog" className="text-sm text-emerald-800 underline">← All guides</Link><h1 className="mt-5 text-3xl sm:text-4xl font-bold break-words">{post.title}</h1>{post.cover_image_url && <img src={post.cover_image_url} alt="" className="mt-6 max-h-[28rem] w-full rounded-2xl object-cover" />}<article className="prose prose-slate mt-8 max-w-none break-words overflow-x-auto" dangerouslySetInnerHTML={{ __html: post.body_html }} />{post.related_trek_ids?.length > 0 && <section className="mt-10"><h2 className="text-2xl font-bold">Related treks</h2><div className="mt-3 flex flex-wrap gap-3">{post.related_trek_ids.map((trek) => <Link key={trek._id} to={`/packages/${trek.slug}`} className="rounded-xl border px-4 py-3 font-semibold">{trek.name}</Link>)}</div></section>}</main>;
}
