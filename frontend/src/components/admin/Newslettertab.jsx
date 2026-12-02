import { useCallback, useEffect, useState } from 'react';
import { Download, LoaderCircle, Mail, Search, Trash2 } from 'lucide-react';
import { fetchNewsletterCampaigns, fetchNewsletterSubscribers, removeNewsletterSubscriber, sendNewsletterCampaign } from '../../services/adminNewsletter';

const PAGE_SIZE = 25;

export default function NewsletterTab({ campaignsOnly = false }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ subscribers: [], total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState('');
  const [campaigns, setCampaigns] = useState([]); const [campaignForm, setCampaignForm] = useState({ subject: '', preview: '', body_text: '', link_url: '', segment: 'all' }); const [sendingCampaign, setSendingCampaign] = useState(false); const [campaignNotice, setCampaignNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const campaignData = await fetchNewsletterCampaigns();
      setCampaigns(campaignData);
      if (!campaignsOnly) setData(await fetchNewsletterSubscribers({ page, limit: PAGE_SIZE, search }));
    } catch (requestError) {
      setError(requestError.message || 'Could not load subscribers.');
    } finally {
      setLoading(false);
    }
  }, [campaignsOnly, page, search]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [['Email', 'Subscribed at'], ...data.subscribers.map((item) => [item.email, item.subscribed_at])];
    const csv = rows.map((row) => row.map(quote).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `newsletter-subscribers-page-${page}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const remove = async (subscriber) => {
    if (!window.confirm(`Remove ${subscriber.email} from the newsletter list?`)) return;
    setRemoving(subscriber._id);
    setError('');
    try {
      await removeNewsletterSubscriber(subscriber._id);
      if (data.subscribers.length === 1 && page > 1) setPage((current) => current - 1);
      else await load();
    } catch (requestError) {
      setError(requestError.message || 'Could not remove this subscriber.');
    } finally {
      setRemoving('');
    }
  };

  const sendCampaign = async (event) => { event.preventDefault(); if (!window.confirm('Send this newsletter to the selected subscribed segment now?')) return; setSendingCampaign(true); setCampaignNotice(''); setError(''); try { const result = await sendNewsletterCampaign(campaignForm); setCampaignNotice(`Campaign sent: ${result.sent_count} delivered, ${result.failed_count} failed.`); setCampaignForm({ subject: '', preview: '', body_text: '', link_url: '', segment: 'all' }); setCampaigns(await fetchNewsletterCampaigns()); } catch (requestError) { setError(requestError.message || 'Campaign could not be sent.'); } finally { setSendingCampaign(false); } };

  return (
    <section className="p-4 sm:p-6" aria-labelledby="newsletter-admin-title">
      {!campaignsOnly && <><div className="flex flex-wrap items-end justify-between gap-4">
        <div><h2 id="newsletter-admin-title" className="text-lg font-semibold text-slate-900">Newsletter subscribers</h2><p className="mt-1 text-sm text-slate-500">{data.total} email addresses · remove requests from this list here.</p></div>
        <button onClick={exportCsv} disabled={!data.subscribers.length} className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Download size={15} />Export this page</button>
      </div>
      <div className="relative mt-5 max-w-md"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Search subscribers by email" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search email address…" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-600" /></div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
        {loading ? <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" />Loading subscribers…</div>
          : data.subscribers.length === 0 ? <div className="py-12 text-center text-sm text-slate-500"><Mail size={22} className="mx-auto mb-2 text-slate-400" />No subscribers found.</div>
            : <div className="divide-y divide-slate-100">{data.subscribers.map((subscriber) => <article key={subscriber._id} className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5 sm:px-5"><div className="min-w-0"><p className="break-all text-sm font-semibold text-slate-800">{subscriber.email}</p><p className="mt-0.5 text-xs text-slate-500">Subscribed {new Date(subscriber.subscribed_at).toLocaleDateString()}</p></div><button onClick={() => remove(subscriber)} disabled={removing === subscriber._id} aria-label={`Unsubscribe ${subscriber.email}`} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14} />{removing === subscriber._id ? 'Removing…' : 'Unsubscribe'}</button></article>)}</div>}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Page {data.page || page} of {Math.max(1, data.totalPages || 1)}</p><div className="flex gap-2"><button disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Previous</button><button disabled={loading || page >= data.totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Next</button></div></div></>}
      <section className="mt-10 grid gap-6 border-t border-slate-200 pt-6 lg:grid-cols-2"><div><h3 className="text-lg font-semibold">Newsletter campaign</h3><p className="text-xs text-slate-500">Campaigns are sent immediately, in batches, to at most 2,000 active subscribers.</p><form onSubmit={sendCampaign} className="mt-4 space-y-3">{[['subject','Subject'],['preview','Email preview text'],['link_url','Optional call-to-action URL']].map(([key,label]) => <label key={key} className="block text-xs font-semibold">{label}<input value={campaignForm[key]} onChange={(e) => setCampaignForm((old) => ({ ...old, [key]: e.target.value }))} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>)}<label className="block text-xs font-semibold">Audience<select value={campaignForm.segment} onChange={(e) => setCampaignForm((old) => ({ ...old, segment: e.target.value }))} className="mt-1 w-full rounded-lg border p-2.5"><option value="all">All subscribers</option><option value="recent_30_days">Subscribed in last 30 days</option></select></label><label className="block text-xs font-semibold">Message<textarea required minLength={10} maxLength={12000} rows={6} value={campaignForm.body_text} onChange={(e) => setCampaignForm((old) => ({ ...old, body_text: e.target.value }))} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>{campaignForm.body_text && <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold">Preview</p><p className="mt-1 whitespace-pre-line text-sm">{campaignForm.body_text}</p></div>}<button disabled={sendingCampaign} className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{sendingCampaign ? 'Sending…' : 'Send campaign'}</button>{campaignNotice && <p role="status" className="text-sm text-emerald-800">{campaignNotice}</p>}</form></div><div><h3 className="text-lg font-semibold">Campaign results</h3>{campaigns.map((campaign) => <article key={campaign._id} className="mt-3 rounded-xl border p-4"><strong>{campaign.subject}</strong><p className="mt-1 text-xs capitalize text-slate-500">{campaign.status} · {campaign.segment.replaceAll('_',' ')}</p><p className="mt-2 text-xs">Delivered {campaign.sent_count}/{campaign.recipient_count} · Failed {campaign.failed_count}</p><p className="text-xs">Opens {campaign.opened_count} · Clicks {campaign.clicked_count}</p>{campaign.sent_at && <p className="mt-1 text-xs text-slate-500">{new Date(campaign.sent_at).toLocaleString()}</p>}</article>)}</div></section>
    </section>
  );
}
