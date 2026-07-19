import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { 
  RefreshCw, LogOut, Search, Mail, Calendar, AlertTriangle, 
  Sparkles, CheckCircle2, ChevronRight, Inbox, BookOpen, 
  Briefcase, User as UserIcon, Tag
} from 'lucide-react';
import PromiseLedger from './PromiseLedger';

const CATEGORY_COLORS = {
  'Academic': {
    border: 'border-purple-500/20',
    bg: 'bg-purple-950/30',
    text: 'text-purple-300',
    icon: BookOpen
  },
  'Internship/Career': {
    border: 'border-emerald-500/20',
    bg: 'bg-emerald-950/30',
    text: 'text-emerald-300',
    icon: Briefcase
  },
  'Social/Promotions': {
    border: 'border-amber-500/20',
    bg: 'bg-amber-950/30',
    text: 'text-amber-300',
    icon: Tag
  },
  'Personal': {
    border: 'border-blue-500/20',
    bg: 'bg-blue-950/30',
    text: 'text-blue-300',
    icon: UserIcon
  },
  'Other': {
    border: 'border-gray-500/20',
    bg: 'bg-slate-900/40',
    text: 'text-gray-300',
    icon: Mail
  }
};

function Dashboard({ token, user, onLogout, backendUrl }) {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [groupedEmails, setGroupedEmails] = useState({});
  const [priorityEmails, setPriorityEmails] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState({ type: 'all', value: 'All Messages' });
  const [expandedEmailId, setExpandedEmailId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState(user.lastSyncedAt || null);
  const [timeAgoText, setTimeAgoText] = useState('');

  // Handle popstate for browser navigation (back/forward)
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path) => {
    window.history.pushState(null, '', path);
    setCurrentPath(path);
  };

  // Fetch emails, priority items, and latest profile details (for lastSyncedAt)
  const fetchData = useCallback(async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [emailsRes, priorityRes, profileRes] = await Promise.all([
        axios.get(`${backendUrl}/api/emails`, { headers }),
        axios.get(`${backendUrl}/api/emails/priority`, { headers }),
        axios.get(`${backendUrl}/api/auth/me`, { headers })
      ]);
      
      setGroupedEmails(emailsRes.data);
      setPriorityEmails(priorityRes.data);
      if (profileRes.data && profileRes.data.lastSyncedAt) {
        setLastSynced(profileRes.data.lastSyncedAt);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [token, backendUrl]);

  useEffect(() => {
    fetchData();

    // Poll for updates every 30 seconds to reflect automatic background syncs
    const interval = setInterval(() => {
      fetchData();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchData]);

  // Compute and update the relative "Last updated" time string every 10 seconds
  useEffect(() => {
    if (!lastSynced) {
      setTimeAgoText('Never synced');
      return;
    }

    const updateTimeAgo = () => {
      const diffMs = new Date() - new Date(lastSynced);
      const diffMins = Math.floor(diffMs / 60000);
      const diffSecs = Math.floor(diffMs / 1000);

      if (diffSecs < 60) {
        setTimeAgoText('Last updated just now');
      } else if (diffMins === 1) {
        setTimeAgoText('Last updated 1 minute ago');
      } else {
        setTimeAgoText(`Last updated ${diffMins} minutes ago`);
      }
    };

    updateTimeAgo();
    const interval = setInterval(updateTimeAgo, 10000);
    return () => clearInterval(interval);
  }, [lastSynced]);

  const handleSync = async () => {
    if (syncing) return;
    try {
      setSyncing(true);
      setSyncStatus('Connecting to Gmail...');
      
      const res = await axios.get(`${backendUrl}/api/emails/sync`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setSyncStatus(`Successfully classified ${res.data.syncedCount} new emails!`);
      setTimeout(() => setSyncStatus(''), 4000);
      if (res.data.lastSyncedAt) {
        setLastSynced(res.data.lastSyncedAt);
      }
      await fetchData();
    } catch (err) {
      console.error('Sync failed:', err);
      setSyncStatus('Synchronization failed. Please check your credentials.');
      setTimeout(() => setSyncStatus(''), 4000);
    } finally {
      setSyncing(false);
    }
  };

  // Extract list of all companies and compute counts
  const companies = Object.keys(groupedEmails).sort();
  const allEmails = [];
  Object.values(groupedEmails).forEach(list => allEmails.push(...list));
  
  // Sort all emails by date
  allEmails.sort((a, b) => new Date(b.receivedAt) - new Date(a.receivedAt));

  // Compute category counts dynamically
  const categoryCounts = {
    'Academic': 0,
    'Internship/Career': 0,
    'Personal': 0,
    'Social/Promotions': 0,
    'Other': 0
  };
  allEmails.forEach(email => {
    const cat = email.category || 'Other';
    if (categoryCounts[cat] !== undefined) {
      categoryCounts[cat]++;
    } else {
      categoryCounts['Other']++;
    }
  });

  const categoriesList = ['Academic', 'Internship/Career', 'Personal', 'Social/Promotions', 'Other'];

  // Determine currently selected list
  const currentEmails = selectedFilter.type === 'all' 
    ? allEmails 
    : selectedFilter.type === 'category'
      ? allEmails.filter(email => email.category === selectedFilter.value)
      : (groupedEmails[selectedFilter.value] || []);

  // Filter based on search query
  const filteredEmails = currentEmails.filter(email => {
    const query = searchQuery.toLowerCase();
    return (
      email.subject.toLowerCase().includes(query) ||
      email.sender.toLowerCase().includes(query) ||
      email.bodySnippet.toLowerCase().includes(query) ||
      email.topic.toLowerCase().includes(query) ||
      email.company.toLowerCase().includes(query)
    );
  });

  // Helper: Format Date
  const formatDate = (dateString) => {
    const options = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const formatDeadline = (dateString) => {
    if (!dateString) return '';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const isOverdue = (deadlineStr) => {
    if (!deadlineStr) return false;
    return new Date(deadlineStr) < new Date();
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-darkBg text-gray-100">
      
      {/* Header */}
      <header className="glass-panel shrink-0 flex items-center justify-between px-6 py-4 border-b border-gray-800 z-10">
        <div className="flex items-center space-x-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Inbox<span className="gradient-text">IQ</span>
            </h1>
            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">AI Email Manager</p>
          </div>
        </div>

        {/* Sync status alert banner */}
        {syncStatus && (
          <div className="hidden md:flex items-center space-x-2 rounded-lg bg-indigo-950/30 border border-indigo-500/20 px-4 py-1.5 text-xs text-indigo-300 animate-pulse">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>{syncStatus}</span>
          </div>
        )}

        <div className="flex items-center space-x-4">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-gray-400 font-medium">Logged in as</p>
            <p className="text-sm font-semibold text-gray-200">{user.email}</p>
          </div>

          {!user.hasGmailConnected ? (
            <a
              href={`${backendUrl}/auth/google`}
              className="flex items-center space-x-2 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-all shadow-md shadow-indigo-600/15"
            >
              <Sparkles className="h-4 w-4 text-indigo-200" />
              <span>Connect Gmail</span>
            </a>
          ) : (
            <div className="flex flex-col items-end space-y-1">
              <button
                onClick={handleSync}
                disabled={syncing}
                className={`flex items-center space-x-2 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-all shadow-md shadow-indigo-600/15 ${syncing ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
              {lastSynced && (
                <span className="text-[10px] text-gray-400 font-medium tracking-wide">
                  {timeAgoText}
                </span>
              )}
            </div>
          )}

          <button
            onClick={onLogout}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-800 hover:bg-red-950/30 hover:text-red-400 border border-gray-700/60 transition-all"
            title="Logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Body Layout */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Sidebar */}
        <aside className="glass-panel w-64 shrink-0 flex flex-col border-r border-gray-800 hidden md:flex">
          {/* Sidebar Search */}
          <div className="p-4 border-b border-gray-800">
            <div className="relative">
              <Search className="absolute top-3 left-3 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search inbox..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl bg-slate-950/60 border border-gray-800 py-2.5 pl-9 pr-4 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-indigo-500/50"
              />
            </div>
          </div>

          {/* Categories and Senders/Companies List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            
            {/* General Section */}
            <div className="space-y-1.5">
              {/* All Messages tab */}
              <button
                onClick={() => {
                  setSelectedFilter({ type: 'all', value: 'All Messages' });
                  navigate('/');
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${(selectedFilter.type === 'all' && currentPath !== '/promise-ledger') ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-gray-400 hover:bg-slate-900/50 hover:text-gray-200'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <Inbox className="h-4 w-4" />
                  <span>All Messages</span>
                </div>
                <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] text-gray-400 font-medium">
                  {allEmails.length}
                </span>
              </button>

              {/* Promise Ledger tab */}
              <button
                onClick={() => navigate('/promise-ledger')}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${currentPath === '/promise-ledger' ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-gray-400 hover:bg-slate-900/50 hover:text-gray-200'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <Sparkles className="h-4 w-4 text-indigo-400" />
                  <span>Promise Ledger</span>
                </div>
              </button>
            </div>

            {/* Categories Section */}
            <div className="space-y-1.5">
              <h3 className="px-3 text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-2">Categories</h3>
              {categoriesList.map(cat => {
                const count = categoryCounts[cat];
                const isSelected = selectedFilter.type === 'category' && selectedFilter.value === cat && currentPath !== '/promise-ledger';
                const catStyle = CATEGORY_COLORS[cat] || CATEGORY_COLORS['Other'];
                const CatIcon = catStyle.icon;
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedFilter({ type: 'category', value: cat });
                      navigate('/');
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${isSelected ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-gray-400 hover:bg-slate-900/50 hover:text-gray-200'}`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <CatIcon className="h-4 w-4" />
                      <span>{cat}</span>
                    </div>
                    <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] text-gray-400 font-medium">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Senders / Companies Section */}
            <div className="space-y-1.5">
              <h3 className="px-3 text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-2">Senders / Companies</h3>
              {companies.map(company => {
                const count = groupedEmails[company].length;
                const isSelected = selectedFilter.type === 'company' && selectedFilter.value === company && currentPath !== '/promise-ledger';
                return (
                  <button
                    key={company}
                    onClick={() => {
                      setSelectedFilter({ type: 'company', value: company });
                      navigate('/');
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${isSelected ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-gray-400 hover:bg-slate-900/50 hover:text-gray-200'}`}
                  >
                    <span className="truncate max-w-[120px]">{company}</span>
                    <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] text-gray-400 font-medium">
                      {count}
                    </span>
                  </button>
                );
              })}

              {companies.length === 0 && !loading && (
                <div className="text-center py-6 text-xs text-gray-500">
                  No senders found. Sync to import emails.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Dashboard Main Workspace */}
        <main className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-950/20">
          {currentPath === '/promise-ledger' ? (
            <PromiseLedger 
              token={token} 
              backendUrl={backendUrl} 
              user={user} 
              navigate={navigate} 
            />
          ) : (
            <>
              {/* Main List Column */}
              <div className="flex-1 flex flex-col overflow-y-auto p-6 space-y-6">
                
                {/* Mobile search / Sync alert */}
                <div className="md:hidden flex flex-col space-y-4">
                  <div className="relative">
                    <Search className="absolute top-3 left-3 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search emails..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full rounded-xl bg-slate-950/60 border border-gray-800 py-2.5 pl-9 pr-4 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  {syncStatus && (
                    <div className="flex items-center space-x-2 rounded-lg bg-indigo-950/30 border border-indigo-500/20 p-3 text-xs text-indigo-300">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                      <span>{syncStatus}</span>
                    </div>
                  )}
                </div>

                {/* Top Priority Pane - "Don't Miss" (rendered on larger screens on right, or top on small screens) */}
                <div className="lg:hidden">
                  <PrioritySection priorityEmails={priorityEmails} onExpandEmail={setExpandedEmailId} formatDate={formatDate} formatDeadline={formatDeadline} isOverdue={isOverdue} />
                </div>

                {/* Email list panel */}
                <div className="flex flex-col space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold tracking-tight flex items-center space-x-2">
                        <span>{selectedFilter.value}</span>
                        {selectedFilter.type !== 'all' && (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-900 border border-gray-800 text-gray-400">
                            {currentEmails.length}
                          </span>
                        )}
                      </h2>
                      <p className="text-xs text-gray-400">
                        {searchQuery ? `Showing ${filteredEmails.length} matching search results` : 'Classified emails by sender and topic'}
                      </p>
                    </div>
                  </div>

                  {loading ? (
                    <div className="flex py-12 justify-center">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
                    </div>
                  ) : filteredEmails.length === 0 ? (
                    <div className="glass-card rounded-2xl p-12 text-center text-gray-400 border border-dashed border-gray-800">
                      <Inbox className="h-8 w-8 mx-auto text-gray-500 mb-3" />
                      <p className="text-sm font-semibold">No emails found</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {searchQuery ? 'Try adjusting your search query' : user.hasGmailConnected ? 'Press "Sync Now" to load and classify emails from Gmail.' : 'Press "Connect Gmail" to link your Gmail account.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {filteredEmails.map((email) => {
                        const isExpanded = expandedEmailId === email._id;
                        const catStyle = CATEGORY_COLORS[email.category] || CATEGORY_COLORS['Other'];
                        const CatIcon = catStyle.icon;
                        const hasDeadline = !!email.deadline;

                        return (
                          <div
                            key={email._id}
                            onClick={() => setExpandedEmailId(isExpanded ? null : email._id)}
                            className={`glass-card rounded-xl p-4 border transition-all cursor-pointer ${isExpanded ? 'border-indigo-500/30 bg-slate-900/60 ring-1 ring-indigo-500/10' : 'border-gray-800/80 hover:bg-slate-900/20'}`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex-1 space-y-1">
                                <div className="flex items-center space-x-2">
                                  {/* Sender Company */}
                                  <span className="text-xs font-black tracking-wide text-gray-300 uppercase">
                                    {email.company}
                                  </span>
                                  <ChevronRight className="h-3 w-3 text-gray-600" />
                                  {/* Topic */}
                                  <span className="text-xs font-semibold text-indigo-400 truncate max-w-[200px]">
                                    {email.topic}
                                  </span>
                                </div>

                                {/* Subject */}
                                <h4 className="text-sm font-bold text-gray-100 leading-snug">
                                  {email.subject}
                                </h4>
                              </div>

                              <div className="flex items-center space-x-2 shrink-0">
                                {/* Urgency Badge */}
                                {email.urgency === 'high' && (
                                  <span className="flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-red-500/25 bg-red-950/20 text-red-400">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    <span>High</span>
                                  </span>
                                )}

                                {/* Category Badge */}
                                <span className={`flex items-center space-x-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${catStyle.border} ${catStyle.bg} ${catStyle.text}`}>
                                  <CatIcon className="h-2.5 w-2.5" />
                                  <span>{email.category}</span>
                                </span>

                                {/* Date */}
                                <span className="text-[10px] font-semibold text-gray-400 pl-1">
                                  {formatDate(email.receivedAt)}
                                </span>
                              </div>
                            </div>

                            {/* Collapsed Snippet */}
                            {!isExpanded && (
                              <p className="text-xs text-gray-400 truncate mt-2">
                                {email.bodySnippet}
                              </p>
                            )}

                            {/* Expanded details */}
                            {isExpanded && (
                              <div className="mt-4 pt-4 border-t border-gray-800/80 space-y-4 animate-fade-in">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                  <div>
                                    <p className="text-gray-500 font-semibold mb-1 uppercase tracking-wide text-[10px]">From Sender</p>
                                    <p className="text-gray-300 font-medium break-all">{email.sender}</p>
                                  </div>
                                  {hasDeadline && (
                                    <div>
                                      <p className="text-gray-500 font-semibold mb-1 uppercase tracking-wide text-[10px]">Action Deadline</p>
                                      <div className="flex items-center space-x-2">
                                        <span className={`flex items-center space-x-1.5 font-bold px-2.5 py-1 rounded-lg border ${isOverdue(email.deadline) ? 'border-red-500/20 bg-red-950/30 text-red-400' : 'border-indigo-500/20 bg-indigo-950/30 text-indigo-300'}`}>
                                          <Calendar className="h-3.5 w-3.5" />
                                          <span>{formatDeadline(email.deadline)}</span>
                                        </span>
                                        {isOverdue(email.deadline) && (
                                          <span className="text-[10px] font-bold text-red-500 uppercase tracking-wider">Overdue</span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>

                                <div>
                                  <p className="text-gray-500 font-semibold mb-1.5 uppercase tracking-wide text-[10px]">Message Snippet</p>
                                  <div className="bg-slate-950/50 rounded-xl p-3.5 border border-gray-850 text-xs leading-relaxed text-gray-300 whitespace-pre-wrap max-h-60 overflow-y-auto">
                                    {email.bodySnippet}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column Priorities - "Don't Miss" (Large Screen Layout) */}
              <div className="hidden lg:block w-80 shrink-0 border-l border-gray-800 p-6 overflow-y-auto">
                <PrioritySection priorityEmails={priorityEmails} onExpandEmail={setExpandedEmailId} formatDate={formatDate} formatDeadline={formatDeadline} isOverdue={isOverdue} />
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

// Subcomponent: Priority Pane
function PrioritySection({ priorityEmails, onExpandEmail, formatDate, formatDeadline, isOverdue }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-950/30 text-red-400">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-gray-300">Don't Miss</h3>
      </div>

      <div className="space-y-2.5">
        {priorityEmails.map((email) => {
          const catStyle = CATEGORY_COLORS[email.category] || CATEGORY_COLORS['Other'];
          
          return (
            <div
              key={`priority-${email._id}`}
              onClick={() => onExpandEmail(email._id)}
              className={`glass-card rounded-xl p-3.5 border ${isOverdue(email.deadline) ? 'border-red-500/20 hover:border-red-500/40 bg-red-950/5' : 'border-gray-800 hover:border-indigo-500/30'} cursor-pointer transition-all`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-black uppercase text-gray-400 tracking-wide">{email.company}</span>
                <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${catStyle.border} ${catStyle.bg} ${catStyle.text}`}>
                  {email.category}
                </span>
              </div>
              <h4 className="text-xs font-bold text-gray-200 line-clamp-1 mb-2">
                {email.subject}
              </h4>
              <div className="flex items-center justify-between text-[10px]">
                <span className={`flex items-center space-x-1 font-bold ${isOverdue(email.deadline) ? 'text-red-400' : 'text-indigo-300'}`}>
                  <Calendar className="h-3 w-3" />
                  <span>Due: {formatDeadline(email.deadline)}</span>
                </span>
                <span className="text-gray-500 font-medium">{formatDate(email.receivedAt)}</span>
              </div>
            </div>
          );
        })}

        {priorityEmails.length === 0 && (
          <div className="glass-card rounded-xl p-6 text-center border border-gray-800/80 text-gray-500">
            <CheckCircle2 className="h-6 w-6 mx-auto text-emerald-500/60 mb-2" />
            <p className="text-xs font-bold text-gray-400">All Caught Up!</p>
            <p className="text-[10px] text-gray-500 mt-0.5">No emails with upcoming deadlines found.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
