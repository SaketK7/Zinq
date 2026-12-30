import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Check, Edit3 } from 'lucide-react';
import type { PostMetrics, SocialAccount, SocialPost } from '../types';

interface AnalyticsDashboardProps {
  accounts: SocialAccount[];
  posts: SocialPost[];
  onUpdateMetrics: (postId: string, metrics: PostMetrics) => Promise<void>;
  onNavigateAccounts: () => void;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TIME_WINDOWS = ['08:00', '11:00', '14:00', '18:00'];

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

export function AnalyticsDashboard({
  accounts,
  posts,
  onUpdateMetrics,
  onNavigateAccounts,
}: AnalyticsDashboardProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [editingMetricsId, setEditingMetricsId] = useState<string | null>(null);
  const [metricsDraft, setMetricsDraft] = useState<PostMetrics>({
    impressions: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    clicks: 0,
  });

  const filteredAccounts = useMemo(() => {
    if (selectedPlatform === 'all') return accounts;
    return accounts.filter((a) => {
      const label = a.platform === 'other' ? a.customPlatformName || 'Other' : a.platform;
      return label.toLowerCase() === selectedPlatform.toLowerCase();
    });
  }, [accounts, selectedPlatform]);

  const publishedPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (p.status !== 'published') return false;
        if (selectedPlatform === 'all') return true;
        return p.platforms.some((pl) => pl.toLowerCase() === selectedPlatform.toLowerCase());
      }),
    [posts, selectedPlatform]
  );

  const kpis = useMemo(() => {
    const totalFollowers = filteredAccounts.reduce((acc, item) => acc + (item.followers || 0), 0);
    const avgEng =
      filteredAccounts.length > 0
        ? filteredAccounts.reduce((acc, item) => acc + (item.engagementRate || 0), 0) /
          filteredAccounts.length
        : 0;
    const totalImpressions = publishedPosts.reduce(
      (acc, p) => acc + (p.metrics?.impressions || 0),
      0
    );
    const totalInteractions = publishedPosts.reduce(
      (acc, p) =>
        acc +
        (p.metrics?.likes || 0) +
        (p.metrics?.comments || 0) +
        (p.metrics?.shares || 0) +
        (p.metrics?.saves || 0),
      0
    );
    const totalClicks = publishedPosts.reduce((acc, p) => acc + (p.metrics?.clicks || 0), 0);
    return {
      totalFollowers,
      avgEng,
      totalImpressions,
      totalInteractions,
      totalClicks,
    };
  }, [filteredAccounts, publishedPosts]);

  const channelChartData = useMemo(() => {
    return filteredAccounts.map((acc) => ({
      name:
        acc.platform === 'other'
          ? acc.customPlatformName || 'Other'
          : acc.platform.charAt(0).toUpperCase() + acc.platform.slice(1),
      handle: acc.handle,
      avgReach: acc.avgReach,
      followers: acc.followers,
      engagementRate: acc.engagementRate,
    }));
  }, [filteredAccounts]);

  // Build audience active-hours score matrix directly from connected accounts' peakHours
  const heatmapData = useMemo(() => {
    const matrix: Record<string, Record<string, number>> = {};
    DAYS.forEach((d) => {
      matrix[d] = {};
      TIME_WINDOWS.forEach((t) => {
        matrix[d][t] = 1;
      });
    });

    filteredAccounts.forEach((acc) => {
      acc.peakHours.forEach((peak) => {
        const dayMatch = DAYS.find((d) => peak.toLowerCase().includes(d.toLowerCase()));
        if (!dayMatch) return;
        const hourMatch = peak.match(/(\d{1,2}):/);
        const hour = hourMatch ? Number(hourMatch[1]) : 11;
        const bucket =
          hour < 10 ? '08:00' : hour < 13 ? '11:00' : hour < 16 ? '14:00' : '18:00';
        matrix[dayMatch][bucket] = Math.min(4, (matrix[dayMatch][bucket] || 1) + 2);
      });
    });

    return matrix;
  }, [filteredAccounts]);

  const startEditingMetrics = (post: SocialPost) => {
    setEditingMetricsId(post.id);
    setMetricsDraft({ ...post.metrics });
  };

  const saveMetrics = async (postId: string) => {
    await onUpdateMetrics(postId, metricsDraft);
    setEditingMetricsId(null);
  };

  const platformFilterOptions = useMemo(() => {
    const names = accounts.map((a) =>
      a.platform === 'other'
        ? a.customPlatformName || 'Other'
        : a.platform.charAt(0).toUpperCase() + a.platform.slice(1)
    );
    return ['all', ...Array.from(new Set(names))];
  }, [accounts]);

  if (accounts.length === 0 && posts.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
        <BarChart3 className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900">Connect accounts to unlock analytics</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Add your Instagram, LinkedIn, X, Facebook, or other handles to track cross-platform reach, engagement rates, and optimal posting windows.
        </p>
        <button
          type="button"
          onClick={onNavigateAccounts}
          className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          Manage Connected Accounts
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Platform Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Cross-account engagement overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live rollup across {filteredAccounts.length} connected handle
            {filteredAccounts.length === 1 ? '' : 's'} and {publishedPosts.length} published campaign
            {publishedPosts.length === 1 ? '' : 's'}.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {platformFilterOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setSelectedPlatform(opt)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedPlatform === opt
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt === 'all' ? 'All Accounts' : opt}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Connected audience</div>
          <div className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {formatCompact(kpis.totalFollowers)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {filteredAccounts.length} active channel{filteredAccounts.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Avg engagement rate</div>
          <div className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {kpis.avgEng.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-green-700 font-medium">
            Healthy cross-channel baseline
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Published impressions</div>
          <div className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {formatCompact(kpis.totalImpressions)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            From {publishedPosts.length} published campaign{publishedPosts.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total engagements & clicks</div>
          <div className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {formatCompact(kpis.totalInteractions + kpis.totalClicks)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatCompact(kpis.totalInteractions)} interactions · {formatCompact(kpis.totalClicks)} clicks
          </div>
        </div>
      </section>

      {/* Charts Row: Platform Comparison + Optimal Posting Time Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bar Chart */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Average reach by connected channel</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Organic post reach compared across your active social handles.
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            {channelChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCompact(Number(v))}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="avgReach" name="Avg Reach" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No channel reach data available.
              </div>
            )}
          </div>
        </section>

        {/* Optimal Posting Windows Heatmap */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Optimal posting time heatmap</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Darker cells mark peak audience activity windows used by the AI scheduler.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-1.5">
              <thead>
                <tr>
                  <th className="text-left font-medium text-slate-500 pb-1">Day</th>
                  {TIME_WINDOWS.map((tw) => (
                    <th key={tw} className="text-center font-mono font-medium text-slate-500 pb-1">
                      {tw}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day}>
                    <td className="font-medium text-slate-700 pr-2">{day}</td>
                    {TIME_WINDOWS.map((tw) => {
                      const intensity = heatmapData[day]?.[tw] || 1;
                      const cellClass =
                        intensity >= 4
                          ? 'bg-blue-700 text-white'
                          : intensity >= 3
                            ? 'bg-blue-500 text-white'
                            : intensity >= 2
                              ? 'bg-blue-100 text-blue-900'
                              : 'bg-slate-100 text-slate-500';
                      const label =
                        intensity >= 3 ? 'Peak' : intensity >= 2 ? 'Good' : 'Low';
                      return (
                        <td
                          key={tw}
                          className={`rounded-md py-2 text-center font-medium text-[11px] ${cellClass}`}
                        >
                          {label}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Published Campaigns Performance Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Published campaign metrics</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Track impressions, likes, comments, shares, saves, and link clicks—or update figures manually.
            </p>
          </div>
        </div>

        {publishedPosts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No published campaigns yet. Publish a post from the Scribble Studio or Queue to track metrics here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Campaign</th>
                  <th className="py-3 px-3">Channels</th>
                  <th className="py-3 px-3 text-right">Impressions</th>
                  <th className="py-3 px-3 text-right">Likes</th>
                  <th className="py-3 px-3 text-right">Comments</th>
                  <th className="py-3 px-3 text-right">Shares</th>
                  <th className="py-3 px-3 text-right">Clicks</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {publishedPosts.map((post) => {
                  const isEditing = editingMetricsId === post.id;
                  return (
                    <tr key={post.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5">
                        <div className="font-medium text-slate-900 max-w-xs truncate">{post.title}</div>
                        <div className="text-[11px] text-slate-500 capitalize">{post.format}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{post.platforms.join(', ')}</td>
                      {isEditing ? (
                        <>
                          {(['impressions', 'likes', 'comments', 'shares', 'clicks'] as const).map(
                            (field) => (
                              <td key={field} className="py-2 px-2 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  value={metricsDraft[field]}
                                  onChange={(e) =>
                                    setMetricsDraft({
                                      ...metricsDraft,
                                      [field]: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-20 text-right font-mono tabular-nums text-xs px-2 py-1 border border-blue-400 rounded bg-white focus:outline-none"
                                />
                              </td>
                            )
                          )}
                          <td className="py-2 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => saveMetrics(post.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800 whitespace-nowrap shrink-0"
                            >
                              <Check className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                            {post.metrics.impressions.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                            {post.metrics.likes.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                            {post.metrics.comments.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                            {post.metrics.shares.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                            {post.metrics.clicks.toLocaleString()}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => startEditingMetrics(post)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Log Metrics</span>
                            </button>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
