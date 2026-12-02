import { useCallback, useEffect, useState } from 'react';
import { Star, Check, X, Trash2, RefreshCw, LoaderCircle, MessageSquare } from 'lucide-react';
import { fetchAdminReviews, updateReviewStatus, deleteReview } from '../../services/adminReviews';

const STATUS_TABS = ['all', 'pending', 'approved', 'rejected'];

function StarRating({ rating }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={13}
          className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}
        />
      ))}
    </span>
  );
}

function StatusBadge({ status }) {
  const styles = {
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${styles[status] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>
      {status}
    </span>
  );
}

export default function ReviewsTab() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [reviews, setReviews] = useState([]);
  const [counts, setCounts] = useState({ all: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acting, setActing] = useState(''); // reviewId being acted on

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Fetch all reviews once to build counts; filter client-side for snappy tab switching
      const data = await fetchAdminReviews();
      const list = Array.isArray(data) ? data : (data.reviews ?? []);
      setReviews(list);
      setCounts({
        all: list.length,
        pending: list.filter((r) => r.status === 'pending').length,
        approved: list.filter((r) => r.status === 'approved').length,
        rejected: list.filter((r) => r.status === 'rejected').length,
      });
    } catch (err) {
      setError(err.message || 'Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleStatus = async (review, status) => {
    if (acting) return;
    setActing(review._id || review.id);
    setError('');
    try {
      const updated = await updateReviewStatus(review._id || review.id, status);
      setReviews((prev) =>
        prev.map((r) => (r._id === updated._id || r.id === updated.id ? { ...r, ...updated } : r))
      );
      setCounts((prev) => {
        const next = { ...prev };
        next[review.status] = Math.max(0, next[review.status] - 1);
        next[status] = (next[status] || 0) + 1;
        return next;
      });
    } catch (err) {
      setError(err.message || 'Could not update review status.');
    } finally {
      setActing('');
    }
  };

  const handleDelete = async (review) => {
    const id = review._id || review.id;
    if (!window.confirm('Delete this review permanently?')) return;
    if (acting) return;
    setActing(id);
    setError('');
    try {
      await deleteReview(id);
      setReviews((prev) => prev.filter((r) => (r._id || r.id) !== id));
      setCounts((prev) => ({
        ...prev,
        all: Math.max(0, prev.all - 1),
        [review.status]: Math.max(0, prev[review.status] - 1),
      }));
    } catch (err) {
      setError(err.message || 'Could not delete review.');
    } finally {
      setActing('');
    }
  };

  const visible = activeFilter === 'all'
    ? reviews
    : reviews.filter((r) => r.status === activeFilter);

  return (
    <section className="p-4 sm:p-6" aria-labelledby="reviews-admin-title">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="reviews-admin-title" className="text-lg font-semibold text-slate-900">Customer Reviews</h2>
          <p className="mt-1 text-sm text-slate-500">Moderate, approve, or remove trek reviews.</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          aria-label="Refresh reviews"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filter tabs */}
      <div className="mt-5 flex max-w-full overflow-x-auto gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveFilter(tab)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold capitalize transition-colors ${
              activeFilter === tab
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab}
            {counts[tab] > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                activeFilter === tab
                  ? tab === 'pending' ? 'bg-amber-100 text-amber-700'
                    : tab === 'approved' ? 'bg-emerald-100 text-emerald-700'
                    : tab === 'rejected' ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-200 text-slate-700'
                  : 'bg-slate-200 text-slate-500'
              }`}>
                {counts[tab]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <LoaderCircle size={17} className="animate-spin" /> Loading reviews…
          </div>
        ) : visible.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            <MessageSquare size={22} className="mx-auto mb-2 text-slate-300" />
            No {activeFilter !== 'all' ? activeFilter : ''} reviews found.
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="px-5 py-3.5 font-semibold">Trek</th>
                    <th className="px-5 py-3.5 font-semibold">Reviewer</th>
                    <th className="px-5 py-3.5 font-semibold">Rating</th>
                    <th className="px-5 py-3.5 font-semibold">Comment</th>
                    <th className="px-5 py-3.5 font-semibold">Date</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((review) => {
                    const id = review._id || review.id;
                    const isBusy = acting === id;
                    return (
                      <tr key={id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-4 text-sm font-medium text-slate-800 max-w-[160px] truncate">
                          {review.trek || review.trekName || '—'}
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-700">
                          <p className="font-semibold">{review.name || review.reviewerName || 'Anonymous'}</p>
                          {review.email && (
                            <p className="text-xs text-slate-400 truncate max-w-[160px]">{review.email}</p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <StarRating rating={review.rating ?? 0} />
                          <span className="mt-0.5 block text-xs text-slate-400">{review.rating ?? 0}/5</span>
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-600 max-w-[220px]">
                          <p className="line-clamp-2">{review.comment || review.body || '—'}</p>
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-500 whitespace-nowrap">
                          {review.createdAt
                            ? new Date(review.createdAt).toLocaleDateString()
                            : '—'}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={review.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {review.status !== 'approved' && (
                              <button
                                onClick={() => handleStatus(review, 'approved')}
                                disabled={isBusy}
                                title="Approve"
                                aria-label="Approve review"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
                              >
                                <Check size={13} /> Approve
                              </button>
                            )}
                            {review.status !== 'rejected' && (
                              <button
                                onClick={() => handleStatus(review, 'rejected')}
                                disabled={isBusy}
                                title="Reject"
                                aria-label="Reject review"
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                              >
                                <X size={13} /> Reject
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(review)}
                              disabled={isBusy}
                              title="Delete"
                              aria-label="Delete review"
                              className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 lg:hidden">
              {visible.map((review) => {
                const id = review._id || review.id;
                const isBusy = acting === id;
                return (
                  <article key={id} className="p-4 sm:p-5 bg-white">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {review.trek || review.trekName || '—'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {review.name || review.reviewerName || 'Anonymous'}
                        </p>
                      </div>
                      <StatusBadge status={review.status} />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <StarRating rating={review.rating ?? 0} />
                      <span className="text-xs text-slate-400">{review.rating ?? 0}/5</span>
                    </div>
                    {(review.comment || review.body) && (
                      <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                        {review.comment || review.body}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-slate-400">
                      {review.createdAt ? new Date(review.createdAt).toLocaleDateString() : '—'}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      {review.status !== 'approved' && (
                        <button
                          onClick={() => handleStatus(review, 'approved')}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <Check size={13} /> Approve
                        </button>
                      )}
                      {review.status !== 'rejected' && (
                        <button
                          onClick={() => handleStatus(review, 'rejected')}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <X size={13} /> Reject
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(review)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Showing {visible.length} of {counts.all} total review{counts.all !== 1 ? 's' : ''}.
      </p>
    </section>
  );
}
