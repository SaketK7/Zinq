import React, { useState } from 'react';
import { Globe, Link2, Plus, Trash2 } from 'lucide-react';
import { PLATFORM_OPTIONS } from '../lib/constants';
import type { PlatformKey, SocialAccount } from '../types';

interface ConnectedAccountsProps {
  accounts: SocialAccount[];
  onAddAccount: (
    account: Omit<SocialAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateAccount: (
    accountId: string,
    patch: Partial<
      Pick<
        SocialAccount,
        'autoPublishEnabled' | 'status' | 'webhookUrl' | 'followers' | 'engagementRate'
      >
    >
  ) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
}

export function ConnectedAccounts({
  accounts,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
}: ConnectedAccountsProps) {
  const [platform, setPlatform] = useState<PlatformKey>('instagram');
  const [customPlatformName, setCustomPlatformName] = useState<string>('');
  const [handle, setHandle] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('');
  const [followers, setFollowers] = useState<string>('12000');
  const [engagementRate, setEngagementRate] = useState<string>('3.5');
  const [avgReach, setAvgReach] = useState<string>('5400');
  const [peakHoursInput, setPeakHoursInput] = useState<string>('Tue 11:00, Thu 14:30');
  const [webhookUrl, setWebhookUrl] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!handle.trim()) {
      setFormError('Enter a social handle or page username.');
      return;
    }
    if (platform === 'other' && !customPlatformName.trim()) {
      setFormError('Enter the name of the custom platform.');
      return;
    }

    const peaks = peakHoursInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);

    setSubmitting(true);
    try {
      await onAddAccount({
        platform,
        customPlatformName: platform === 'other' ? customPlatformName.trim() : '',
        handle: handle.trim(),
        displayName: displayName.trim() || handle.trim(),
        followers: Math.max(0, Number(followers) || 0),
        engagementRate: Math.min(100, Math.max(0, Number(engagementRate) || 0)),
        avgReach: Math.max(0, Number(avgReach) || 0),
        peakHours: peaks.length > 0 ? peaks : ['Tue 10:00', 'Thu 14:00'],
        webhookUrl: webhookUrl.trim(),
        autoPublishEnabled: true,
        status: 'connected',
      });
      setHandle('');
      setDisplayName('');
      setCustomPlatformName('');
      setWebhookUrl('');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not add account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Connected Handles Table / List */}
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Connected social handles</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every connected handle with Auto-Publish enabled receives tailored content in one click.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {accounts.filter((a) => a.status === 'connected').length} active
          </span>
        </div>

        {accounts.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Globe className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-900">No social handles connected yet</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Use the form on the right to connect Instagram, LinkedIn, X, Facebook, or any custom channel.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {accounts.map((acc) => {
              const platformTitle =
                acc.platform === 'other'
                  ? acc.customPlatformName || 'Custom Platform'
                  : PLATFORM_OPTIONS.find((p) => p.key === acc.platform)?.label || acc.platform;

              return (
                <div
                  key={acc.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-slate-900">{platformTitle}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-xs text-slate-700 truncate">{acc.handle}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                      <span>{acc.followers.toLocaleString()} followers</span>
                      <span>·</span>
                      <span>{acc.engagementRate.toFixed(1)}% eng. rate</span>
                      <span>·</span>
                      <span>{acc.avgReach.toLocaleString()} avg reach</span>
                      <span>·</span>
                      <span>Peaks: {acc.peakHours.join(', ')}</span>
                    </div>
                    {acc.webhookUrl && (
                      <div className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-mono truncate max-w-md">
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{acc.webhookUrl}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAccount(acc.id, {
                          autoPublishEnabled: !acc.autoPublishEnabled,
                        })
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        acc.autoPublishEnabled
                          ? 'bg-blue-50 border-blue-200 text-blue-800'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      {acc.autoPublishEnabled ? 'Auto-Publish On' : 'Auto-Publish Off'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAccount(acc.id, {
                          status: acc.status === 'connected' ? 'paused' : 'connected',
                        })
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        acc.status === 'connected'
                          ? 'bg-white border-slate-200 text-green-700 hover:bg-slate-50'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {acc.status === 'connected' ? 'Connected' : 'Paused'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteAccount(acc.id)}
                      aria-label={`Remove ${acc.handle}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Connect New Handle Form */}
      <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900">Connect a social handle</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Add audience metrics for smarter optimal-time suggestions and an optional HTTPS webhook (Zapier, Make, n8n, Buffer) for live dispatch.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Platform</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformKey)}
              className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
            >
              {PLATFORM_OPTIONS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
              <option value="other">Other Platform</option>
            </select>
          </div>

          {platform === 'other' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Custom platform name
              </label>
              <input
                type="text"
                value={customPlatformName}
                onChange={(e) => setCustomPlatformName(e.target.value)}
                maxLength={60}
                placeholder="e.g. Pinterest, Bluesky"
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Handle / Username</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                maxLength={80}
                placeholder="@yourbrand"
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={100}
                placeholder="Your Brand"
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Followers</label>
              <input
                type="number"
                min={0}
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
                className="w-full text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Eng. %</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={engagementRate}
                onChange={(e) => setEngagementRate(e.target.value)}
                className="w-full text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Avg Reach</label>
              <input
                type="number"
                min={0}
                value={avgReach}
                onChange={(e) => setAvgReach(e.target.value)}
                className="w-full text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Audience peak hours (comma-separated)
            </label>
            <input
              type="text"
              value={peakHoursInput}
              onChange={(e) => setPeakHoursInput(e.target.value)}
              placeholder="Tue 11:00, Thu 14:30, Sat 10:00"
              className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Publishing Webhook URL (optional)
            </label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              maxLength={300}
              placeholder="https://hooks.zapier.com/hooks/catch/..."
              className="w-full text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{submitting ? 'Connecting...' : 'Connect Handle'}</span>
          </button>
        </form>
      </aside>
    </div>
  );
}
