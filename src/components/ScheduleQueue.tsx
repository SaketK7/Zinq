import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import type { ContentFormat, PostStatus, PublishDispatchResult, SocialAccount, SocialPost } from '../types';

interface ScheduleQueueProps {
  posts: SocialPost[];
  accounts: SocialAccount[];
  loading: boolean;
  onPublishNow: (post: SocialPost) => Promise<PublishDispatchResult[]>;
  onReschedule: (postId: string, newIsoDate: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onNewPost: () => void;
}

function formatDateTime(iso: string): string {
  if (!iso) return 'Unscheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unscheduled';
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function toDatetimeLocal(iso: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 18 * 3600 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function ScheduleQueue({
  posts,
  accounts,
  loading,
  onPublishNow,
  onReschedule,
  onDeletePost,
  onNewPost,
}: ScheduleQueueProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | PostStatus>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | ContentFormat>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [reschedulePostId, setReschedulePostId] = useState<string | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState<string>('');
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [dispatchFeedback, setDispatchFeedback] = useState<{
    postId: string;
    results: PublishDispatchResult[];
  } | null>(null);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter !== 'all' && post.status !== statusFilter) return false;
      if (formatFilter !== 'all' && post.format !== formatFilter) return false;
      if (q) {
        const hay = `${post.title} ${post.prompt} ${post.platforms.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, statusFilter, formatFilter, searchQuery]);

  // 7-day upcoming schedule strip
  const weekDays = useMemo(() => {
    const days: Array<{ key: string; label: string; dayNum: string; items: SocialPost[] }> = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const d = new Date(today.getTime() + i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const items = posts.filter((p) => {
        if (p.status !== 'scheduled' || !p.scheduledFor) return false;
        const pd = new Date(p.scheduledFor);
        return !Number.isNaN(pd.getTime()) && pd.toISOString().slice(0, 10) === key;
      });
      days.push({
        key,
        label: i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' }),
        dayNum: String(d.getDate()),
        items,
      });
    }
    return days;
  }, [posts]);

  const counts = useMemo(
    () => ({
      all: posts.length,
      scheduled: posts.filter((p) => p.status === 'scheduled').length,
      published: posts.filter((p) => p.status === 'published').length,
      draft: posts.filter((p) => p.status === 'draft').length,
    }),
    [posts]
  );

  const recommendedSlots = useMemo(() => {
    const allPeaks = accounts.flatMap((a) =>
      a.peakHours.map((slot) => ({
        platform: a.platform === 'other' ? a.customPlatformName || 'Other' : a.platform,
        handle: a.handle,
        slot,
      }))
    );
    return allPeaks.slice(0, 4);
  }, [accounts]);

  const handleTriggerPublish = async (post: SocialPost) => {
    setPublishingId(post.id);
    try {
      const results = await onPublishNow(post);
      setDispatchFeedback({ postId: post.id, results });
    } finally {
      setPublishingId(null);
    }
  };

  const handleSaveReschedule = async (postId: string) => {
    if (!rescheduleValue) return;
    await onReschedule(postId, new Date(rescheduleValue).toISOString());
    setReschedulePostId(null);
  };

  return (
    <div className="space-y-6">
      {/* 7-Day Publishing Calendar Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Next 7 days schedule</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated multi-platform queue aligned to your connected audience peaks.
            </p>
          </div>
          {recommendedSlots.length > 0 && (
            <div className="text-xs text-slate-500">
              <span className="font-medium text-slate-700">Peak windows: </span>
              {recommendedSlots.map((s, idx) => (
                <span key={`${s.handle}-${s.slot}-${idx}`}>
                  {idx > 0 && <span className="mx-1.5 text-slate-300">·</span>}
                  <span className="font-mono tabular-nums text-slate-700">{s.slot}</span>
                  <span className="capitalize"> ({s.platform})</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {weekDays.map((day) => (
            <div
              key={day.key}
              className={`rounded-lg border p-3 min-h-[104px] flex flex-col justify-between ${
                day.items.length > 0
                  ? 'bg-blue-50/40 border-blue-200'
                  : 'bg-slate-50/60 border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{day.label}</span>
                <span className="font-mono tabular-nums text-slate-500">{day.dayNum}</span>
              </div>

              {day.items.length > 0 ? (
                <div className="mt-2 space-y-1.5">
                  {day.items.slice(0, 2).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setExpandedPostId(item.id)}
                      className="w-full text-left block bg-white border border-blue-200 rounded px-2 py-1 hover:border-blue-400 transition-colors"
                    >
                      <div className="text-[11px] font-medium text-slate-900 truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-blue-700">
                        {new Date(item.scheduledFor).toLocaleTimeString(undefined, {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}{' '}
                        · {item.format}
                      </div>
                    </button>
                  ))}
                  {day.items.length > 2 && (
                    <div className="text-[10px] text-slate-500 font-mono">
                      +{day.items.length - 2} more
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 mt-4">Open slot</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Filters & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                { key: 'all', label: `All (${counts.all})` },
                { key: 'scheduled', label: `Scheduled (${counts.scheduled})` },
                { key: 'published', label: `Published (${counts.published})` },
                { key: 'draft', label: `Drafts (${counts.draft})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            {(['all', 'post', 'reel', 'story'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  formatFilter === fmt
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fmt === 'all' ? 'All Formats' : fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search campaigns or platforms..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Queue List */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {[1, 2, 3].map((n) => (
            <div key={n} className="p-5 flex items-center gap-4 animate-pulse">
              <div className="w-16 h-16 rounded-lg bg-slate-200 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">No posts in this view</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Create your next Post, Reel, or Story in the Scribble Studio and schedule it across all connected social handles.
          </p>
          <button
            type="button"
            onClick={onNewPost}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Scribble Post</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredPosts.map((post) => {
            const isExpanded = expandedPostId === post.id;
            const isRescheduling = reschedulePostId === post.id;
            const statusTextColor =
              post.status === 'published'
                ? 'text-green-700'
                : post.status === 'scheduled'
                  ? 'text-blue-700'
                  : 'text-amber-700';

            return (
              <article key={post.id} className="p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {post.mediaPreviewUrl ? (
                      <img
                        src={post.mediaPreviewUrl}
                        alt={post.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center text-xs font-medium text-slate-500 capitalize shrink-0">
                        {post.format}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">{post.title}</h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span className={`font-medium capitalize ${statusTextColor}`}>
                          {post.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{post.format}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.platforms.join(', ')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {post.status === 'published'
                            ? `Published ${formatDateTime(post.publishedAt || post.scheduledFor)}`
                            : formatDateTime(post.scheduledFor)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-1">{post.visualSummary || post.prompt}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {post.status !== 'published' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTriggerPublish(post)}
                          disabled={publishingId === post.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                        >
                          {publishingId === post.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>Post Now to All</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReschedulePostId(isRescheduling ? null : post.id);
                            setRescheduleValue(toDatetimeLocal(post.scheduledFor));
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Reschedule</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Variants ({post.variants.length})</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeletePost(post.id)}
                      aria-label={`Delete ${post.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {dispatchFeedback && dispatchFeedback.postId === post.id && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-xs text-green-900 space-y-1">
                    <div className="font-semibold">Published to all target handles</div>
                    {dispatchFeedback.results.map((r, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                        <span>
                          {r.platform} ({r.handle})
                        </span>
                        <span>{r.detail}</span>
                      </div>
                    ))}
                  </div>
                )}

                {isRescheduling && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      type="datetime-local"
                      value={rescheduleValue}
                      onChange={(e) => setRescheduleValue(e.target.value)}
                      className="text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveReschedule(post.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      Save Time
                    </button>
                    <button
                      type="button"
                      onClick={() => setReschedulePostId(null)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {isExpanded && (
                  <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {post.variants.map((variant, idx) => (
                      <div
                        key={`${variant.platform}-${idx}`}
                        className="bg-slate-50/70 border border-slate-200/80 rounded-lg p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">{variant.platform}</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {variant.optimalTimeLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                          {variant.caption}
                        </p>
                        {variant.hashtags.length > 0 && (
                          <div className="text-xs text-blue-700 font-medium">
                            {variant.hashtags.join(' ')}
                          </div>
                        )}
                        {variant.reelScenes && variant.reelScenes.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-200/60 text-[11px] text-slate-600 space-y-0.5">
                            <div className="font-medium text-slate-800">Reel scenes:</div>
                            {variant.reelScenes.map((s, si) => (
                              <div key={si}>• {s}</div>
                            ))}
                          </div>
                        )}
                        {variant.storyFrames && variant.storyFrames.length > 0 && (
                          <div className="pt-1.5 border-t border-slate-200/60 text-[11px] text-slate-600 space-y-0.5">
                            <div className="font-medium text-slate-800">Story slides:</div>
                            {variant.storyFrames.map((f, fi) => (
                              <div key={fi}>• {f}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
