import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  CalendarClock,
  Database,
  LogIn,
  LogOut,
  Menu,
  PenTool,
  Share2,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScribbleStudio } from './components/ScribbleStudio';
import { ScheduleQueue } from './components/ScheduleQueue';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ConnectedAccounts } from './components/ConnectedAccounts';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { buildSampleAccounts, buildSamplePosts, GENERATED_ASSETS } from './lib/constants';
import {
  createSocialAccount,
  createSocialPost,
  deleteSocialAccount,
  deleteSocialPost,
  ensureUserProfile,
  fetchUserWorkspace,
  seedSampleWorkspace,
  updatePostMetrics,
  updatePostScheduleOrPublish,
  updateSocialAccount,
} from './lib/workspaceData';
import type {
  PostMetrics,
  PublishDispatchResult,
  SocialAccount,
  SocialPost,
  UserProfile,
  WorkspaceTab,
} from './types';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(false);
  const [seedingDemo, setSeedingDemo] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  // Preview state when signed out so every view is immediately usable; replaced by Firestore when signed in.
  const [accounts, setAccounts] = useState<SocialAccount[]>(() =>
    buildSampleAccounts('preview-session').map((a, idx) => ({ ...a, id: `local-acc-${idx}` }))
  );
  const [posts, setPosts] = useState<SocialPost[]>(() =>
    buildSamplePosts('preview-session').map((p, idx) => ({ ...p, id: `local-post-${idx}` }))
  );

  const loadCloudData = useCallback(async (firebaseUser: User) => {
    setLoadingWorkspace(true);
    try {
      const userProfile = await ensureUserProfile(firebaseUser);
      setProfile(userProfile);
      const data = await fetchUserWorkspace(firebaseUser.uid);
      setAccounts(data.accounts);
      setPosts(data.posts);
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void loadCloudData(firebaseUser);
      } else {
        setProfile(null);
        setAccounts(
          buildSampleAccounts('preview-session').map((a, idx) => ({ ...a, id: `local-acc-${idx}` }))
        );
        setPosts(
          buildSamplePosts('preview-session').map((p, idx) => ({ ...p, id: `local-post-${idx}` }))
        );
      }
    });
    return unsub;
  }, [loadCloudData]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleLoadSampleData = async () => {
    if (!user) return;
    setSeedingDemo(true);
    try {
      await seedSampleWorkspace(user.uid);
      await loadCloudData(user);
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleSavePost = async (
    input: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ): Promise<SocialPost | null> => {
    if (user) {
      const created = await createSocialPost(user.uid, input);
      setPosts((prev) => [created, ...prev]);
      return created;
    }
    const localPost: SocialPost = {
      ...input,
      id: `local-post-${Date.now()}`,
      ownerId: 'preview-session',
    };
    setPosts((prev) => [localPost, ...prev]);
    return localPost;
  };

  const handlePublishNowFromQueue = async (post: SocialPost): Promise<PublishDispatchResult[]> => {
    const targets = post.variants.map((variant) => {
      const matched = accounts.find(
        (acc) =>
          acc.status === 'connected' &&
          (acc.platform.toLowerCase() === variant.platformKey.toLowerCase() ||
            acc.customPlatformName.toLowerCase() === variant.platform.toLowerCase())
      );
      return {
        platform: variant.platform,
        handle: matched?.handle || '@northfield.studio',
        webhookUrl: matched?.autoPublishEnabled ? matched.webhookUrl : '',
      };
    });

    const res = await fetch('/api/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        postTitle: post.title,
        format: post.format,
        variants: post.variants,
        targets,
      }),
    });
    const data = await res.json();
    const publishedAt = data.publishedAt || new Date().toISOString();

    if (user) {
      await updatePostScheduleOrPublish(post.id, {
        status: 'published',
        scheduledFor: post.scheduledFor || publishedAt,
        publishedAt,
      });
    }

    setPosts((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? { ...item, status: 'published', publishedAt, scheduledFor: item.scheduledFor || publishedAt }
          : item
      )
    );
    return (data.results || []) as PublishDispatchResult[];
  };

  const handleReschedulePost = async (postId: string, newIsoDate: string) => {
    if (user) {
      await updatePostScheduleOrPublish(postId, {
        status: 'scheduled',
        scheduledFor: newIsoDate,
        publishedAt: '',
      });
    }
    setPosts((prev) =>
      prev.map((item) =>
        item.id === postId ? { ...item, status: 'scheduled', scheduledFor: newIsoDate } : item
      )
    );
  };

  const handleDeletePost = async (postId: string) => {
    if (user) {
      await deleteSocialPost(postId);
    }
    setPosts((prev) => prev.filter((item) => item.id !== postId));
  };

  const handleUpdateMetrics = async (postId: string, metrics: PostMetrics) => {
    if (user) {
      await updatePostMetrics(postId, metrics);
    }
    setPosts((prev) => prev.map((item) => (item.id === postId ? { ...item, metrics } : item)));
  };

  const handleAddAccount = async (
    input: Omit<SocialAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (user) {
      const created = await createSocialAccount(user.uid, input);
      setAccounts((prev) => [...prev, created]);
      return;
    }
    setAccounts((prev) => [
      ...prev,
      { ...input, id: `local-acc-${Date.now()}`, ownerId: 'preview-session' },
    ]);
  };

  const handleUpdateAccount = async (
    accountId: string,
    patch: Partial<
      Pick<
        SocialAccount,
        'autoPublishEnabled' | 'status' | 'webhookUrl' | 'followers' | 'engagementRate'
      >
    >
  ) => {
    if (user) {
      await updateSocialAccount(accountId, patch);
    }
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, ...patch } : acc))
    );
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (user) {
      await deleteSocialAccount(accountId);
    }
    setAccounts((prev) => prev.filter((acc) => acc.id !== accountId));
  };

  const navItems: Array<{ key: WorkspaceTab; label: string; icon: React.ReactNode; count?: number }> =
    useMemo(
      () => [
        { key: 'studio', label: 'Scribble Studio', icon: <PenTool className="w-4 h-4" /> },
        {
          key: 'schedule',
          label: 'Schedule & Queue',
          icon: <CalendarClock className="w-4 h-4" />,
          count: posts.filter((p) => p.status === 'scheduled').length,
        },
        { key: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
        {
          key: 'accounts',
          label: 'Connected Accounts',
          icon: <Share2 className="w-4 h-4" />,
          count: accounts.filter((a) => a.status === 'connected').length,
        },
      ],
      [accounts, posts]
    );

  const activeNavMeta = navItems.find((item) => item.key === activeTab);
  const timezone = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const brandName = profile?.brandName || (user?.displayName ? `${user.displayName.split(' ')[0]} Studio` : 'Northfield Studio');

  const showSamplePrompt =
    Boolean(user) &&
    !loadingWorkspace &&
    accounts.length === 0 &&
    posts.length === 0 &&
    profile?.demoSeeded === false;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-62 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="text-xl font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Zinq
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center gap-3">
            <img
              src={user?.photoURL || GENERATED_ASSETS.avatar}
              alt={user?.displayName || 'Studio profile'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">{brandName}</div>
              <div className="text-[11px] text-slate-500 truncate">
                {user ? 'Cloud synced' : 'Preview workspace'}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 w-64 max-w-full bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-display font-bold text-slate-900">Zinq</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                    activeTab === item.key
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Contextual Breadcrumb on left, Primary Action & Auth on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeNavMeta?.label || 'Scribble Studio'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'studio' && (
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className="px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                New Scribble Post
              </button>
            )}

            {authReady &&
              (user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In with Google</span>
                </button>
              ))}
          </div>
        </header>

        {/* Main Scroll Area */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-3">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError('')}
                className="font-medium underline whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {showSamplePrompt && (
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-slate-900">
                  Your cloud workspace is ready
                </div>
                <p className="text-xs text-slate-500">
                  Start fresh by connecting your own handles, or load a starter kit with 4 sample social accounts and scheduled Posts, Reels, and Stories.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadSampleData}
                disabled={seedingDemo}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seedingDemo ? 'Loading starter kit...' : 'Load Sample Workspace'}</span>
              </button>
            </div>
          )}

          {activeTab === 'studio' && (
            <ScribbleStudio
              accounts={accounts}
              brandName={brandName}
              timezone={timezone}
              isSignedIn={Boolean(user)}
              onSavePost={handleSavePost}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'schedule' && (
            <ScheduleQueue
              posts={posts}
              accounts={accounts}
              loading={loadingWorkspace}
              onPublishNow={handlePublishNowFromQueue}
              onReschedule={handleReschedulePost}
              onDeletePost={handleDeletePost}
              onNewPost={() => setActiveTab('studio')}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsDashboard
              accounts={accounts}
              posts={posts}
              onUpdateMetrics={handleUpdateMetrics}
              onNavigateAccounts={() => setActiveTab('accounts')}
            />
          )}

          {activeTab === 'accounts' && (
            <ConnectedAccounts
              accounts={accounts}
              onAddAccount={handleAddAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
