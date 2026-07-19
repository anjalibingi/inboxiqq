import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { 
  Sparkles, Calendar, User, Mail, CheckCircle2, AlertCircle, 
  Clock, Trash2, ArrowLeft, RefreshCw, AlertTriangle, ExternalLink
} from 'lucide-react';

const STATUS_BADGES = {
  'pending': {
    border: 'border-amber-500/25',
    bg: 'bg-amber-950/20',
    text: 'text-amber-400',
    label: 'Pending'
  },
  'fulfilled': {
    border: 'border-emerald-500/25',
    bg: 'bg-emerald-950/20',
    text: 'text-emerald-400',
    label: 'Fulfilled'
  },
  'broken': {
    border: 'border-red-500/25',
    bg: 'bg-red-950/20',
    text: 'text-red-400',
    label: 'Broken'
  },
  'snoozed': {
    border: 'border-gray-600/30',
    bg: 'bg-slate-900/50',
    text: 'text-gray-400',
    label: 'Snoozed'
  }
};

function PromiseLedger({ token, backendUrl, user, navigate }) {
  const [promises, setPromises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('dateMade');
  const [snoozePromiseId, setSnoozePromiseId] = useState(null);
  const [snoozeDate, setSnoozeDate] = useState('');
  const [scanResult, setScanResult] = useState('');

  // Fetch promises from API
  const fetchPromises = useCallback(async () => {
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${token}` };
      const statusParam = statusFilter === 'all' ? '' : `status=${statusFilter}`;
      const sortParam = `sortBy=${sortBy}`;
      const url = `${backendUrl}/api/promises?${[statusParam, sortParam].filter(Boolean).join('&')}`;
      
      const res = await axios.get(url, { headers });
      setPromises(res.data);
    } catch (err) {
      console.error('Failed to fetch promises:', err);
    } finally {
      setLoading(false);
    }
  }, [token, backendUrl, statusFilter, sortBy]);

  useEffect(() => {
    fetchPromises();
  }, [fetchPromises]);

  // Scan sent folder
  const handleScan = async () => {
    if (scanning) return;
    try {
      setScanning(true);
      setScanResult('Scanning sent folder...');
      const res = await axios.post(`${backendUrl}/api/promises/scan`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setScanResult(`Scan complete! Found ${res.data.newPromisesCount} new commitments.`);
      setTimeout(() => setScanResult(''), 5000);
      await fetchPromises();
    } catch (err) {
      console.error('Scan failed:', err);
      setScanResult('Scan failed. Please reconnect Gmail or try again later.');
      setTimeout(() => setScanResult(''), 5000);
    } finally {
      setScanning(false);
    }
  };

  // Update status (Mark Fulfilled/Mark Broken)
  const handleUpdateStatus = async (id, status) => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      await axios.patch(`${backendUrl}/api/promises/${id}`, { status }, { headers });
      
      // Update local state directly for speedy feedback
      setPromises(prev => prev.map(p => p._id === id ? { ...p, status } : p));
    } catch (err) {
      console.error('Failed to update promise status:', err);
    }
  };

  // Handle Snooze commitment
  const handleSnooze = async (id) => {
    if (!snoozeDate) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      await axios.patch(`${backendUrl}/api/promises/${id}`, { 
        status: 'snoozed', 
        dueDate: snoozeDate 
      }, { headers });
      
      setPromises(prev => prev.map(p => p._id === id ? { ...p, status: 'snoozed', dueDate: snoozeDate } : p));
      setSnoozePromiseId(null);
      setSnoozeDate('');
    } catch (err) {
      console.error('Failed to snooze promise:', err);
    }
  };

  // Delete promise
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this promise from your ledger?')) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${backendUrl}/api/promises/${id}`, { headers });
      setPromises(prev => prev.filter(p => p._id !== id));
    } catch (err) {
      console.error('Failed to delete promise:', err);
    }
  };

  // Helper formatting functions
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const isOverdue = (promise) => {
    if (promise.status !== 'pending' && promise.status !== 'snoozed') return false;
    if (!promise.dueDate) return false;
    return new Date(promise.dueDate) < new Date();
  };

  const getOverduePrompt = (promise) => {
    if (!isOverdue(promise)) return null;
    const due = new Date(promise.dueDate);
    const now = new Date();
    const diffMs = now - due;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays === 1 
      ? 'This was due yesterday — did you follow through?' 
      : `This was due ${diffDays} days ago — did you follow through?`;
  };

  // Compute stat counts from promises list (all matching criteria)
  // Let's load counts by pulling all promises for the user first to make these counts independent of status filter.
  const [stats, setStats] = useState({ total: 0, pending: 0, fulfilled: 0, broken: 0 });

  useEffect(() => {
    const fetchAllCounts = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const res = await axios.get(`${backendUrl}/api/promises`, { headers });
        const all = res.data;
        setStats({
          total: all.length,
          pending: all.filter(p => p.status === 'pending').length,
          fulfilled: all.filter(p => p.status === 'fulfilled').length,
          broken: all.filter(p => p.status === 'broken').length
        });
      } catch (err) {
        console.error('Failed to fetch counts:', err);
      }
    };
    fetchAllCounts();
  }, [promises, token, backendUrl]); // update stats when promises change

  return (
    <div className="flex-1 flex flex-col overflow-y-auto p-6 space-y-6 bg-slate-950/20">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button 
            onClick={() => navigate('/')} 
            className="flex items-center space-x-1.5 text-xs text-gray-400 hover:text-indigo-400 transition-colors mb-2 font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Inbox</span>
          </button>
          <h2 className="text-2xl font-black tracking-tight flex items-center space-x-2">
            <span>Promise Ledger</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-950 border border-gray-800 text-gray-400">
              {stats.total}
            </span>
          </h2>
          <p className="text-xs text-gray-400">Track and manage what you've committed to in sent emails</p>
        </div>

        {/* Scan Button & Feedback */}
        <div className="flex items-center space-x-4">
          {scanResult && (
            <span className="text-xs text-indigo-300 font-semibold animate-pulse">{scanResult}</span>
          )}
          <button
            onClick={handleScan}
            disabled={scanning}
            className={`glow-btn flex items-center space-x-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-3 text-sm font-semibold text-white transition-all shadow-md shadow-indigo-600/15 ${scanning ? 'opacity-70 cursor-not-allowed' : ''}`}
          >
            <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning...' : 'Scan Sent Folder'}</span>
          </button>
        </div>
      </div>

      {/* Summary Bar: Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Promises */}
        <div className="glass-card rounded-xl p-4 border border-gray-850 bg-slate-900/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Made</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-950/40 text-indigo-400 border border-indigo-500/15">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-white">{stats.total}</p>
        </div>

        {/* Pending Promises */}
        <div className="glass-card rounded-xl p-4 border border-gray-850 bg-slate-900/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Pending</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-950/40 text-amber-400 border border-amber-500/15">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-amber-400">{stats.pending}</p>
        </div>

        {/* Fulfilled Promises */}
        <div className="glass-card rounded-xl p-4 border border-gray-850 bg-slate-900/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Fulfilled</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-950/40 text-emerald-400 border border-emerald-500/15">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-400">{stats.fulfilled}</p>
        </div>

        {/* Broken Promises */}
        <div className="glass-card rounded-xl p-4 border border-gray-850 bg-slate-900/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Broken</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-950/40 text-red-400 border border-red-500/15">
              <AlertCircle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-red-400">{stats.broken}</p>
        </div>
      </div>

      {/* Filter / Sorting Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/35 border border-gray-800/80">
        {/* Status filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'pending', 'fulfilled', 'broken', 'snoozed'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all border ${statusFilter === status ? 'bg-indigo-600/15 text-indigo-400 border-indigo-500/30' : 'text-gray-400 hover:bg-slate-900/50 hover:text-gray-200 border-transparent'}`}
            >
              {status}
            </button>
          ))}
        </div>

        {/* Sorting Dropdown */}
        <div className="flex items-center space-x-2 text-xs">
          <span className="text-gray-500 font-semibold uppercase tracking-wide">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg bg-slate-950 border border-gray-800 py-1.5 px-3 text-xs text-gray-200 focus:outline-none focus:border-indigo-500/50"
          >
            <option value="dateMade">Date Made (Newest)</option>
            <option value="dueDate">Due Date (Soonest)</option>
          </select>
        </div>
      </div>

      {/* Promises List / Grid */}
      {loading ? (
        <div className="flex py-12 justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
        </div>
      ) : promises.length === 0 ? (
        <div className="glass-card rounded-2xl p-16 text-center text-gray-400 border border-dashed border-gray-850 max-w-2xl mx-auto w-full">
          <CheckCircle2 className="h-10 w-10 mx-auto text-gray-500 mb-3" />
          <p className="text-sm font-semibold">No commitments found</p>
          <p className="text-xs text-gray-500 mt-1.5 mb-6 max-w-sm mx-auto">
            {statusFilter !== 'all' 
              ? `There are no promises in the "${statusFilter}" category.` 
              : `We didn't detect any explicit promises in your sent folder. Try scanning to scan and extract commitments.`}
          </p>
          {statusFilter === 'all' && (
            <button
              onClick={handleScan}
              disabled={scanning}
              className="mx-auto flex items-center space-x-2 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-all shadow-md shadow-indigo-600/15"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
              <span>Scan my sent emails</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {promises.map((promise) => {
            const badge = STATUS_BADGES[promise.status] || STATUS_BADGES.pending;
            const overduePrompt = getOverduePrompt(promise);
            const isSnoozing = snoozePromiseId === promise._id;

            return (
              <div 
                key={promise._id}
                className={`glass-card rounded-xl p-5 border flex flex-col justify-between ${
                  isOverdue(promise) 
                    ? 'border-red-500/20 bg-red-950/5 hover:border-red-500/30' 
                    : 'border-gray-850 bg-slate-900/20'
                }`}
              >
                <div className="space-y-4">
                  {/* Card Top: Recipient & Badge */}
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-start space-x-2 truncate">
                      <User className="h-4 w-4 text-gray-500 shrink-0 mt-0.5" />
                      <div className="truncate">
                        <p className="text-xs font-bold text-gray-200 truncate">{promise.recipientName || 'Recipient'}</p>
                        <p className="text-[10px] text-gray-500 truncate">{promise.recipientEmail}</p>
                      </div>
                    </div>
                    <span className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badge.border} ${badge.bg} ${badge.text} shrink-0`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Commitment text */}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 text-[10px] mb-1">Commitment Made</p>
                    <p className="text-sm font-bold text-gray-100 leading-relaxed italic bg-slate-950/40 p-3 rounded-lg border border-gray-850">
                      "{promise.commitmentText}"
                    </p>
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-gray-500 font-semibold mb-1 uppercase tracking-wide text-[10px]">Date Made</p>
                      <p className="text-gray-300 font-medium">{formatDate(promise.dateMade)}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-semibold mb-1 uppercase tracking-wide text-[10px]">Due Date</p>
                      <div className="flex items-center space-x-1 text-gray-300 font-medium">
                        <Calendar className="h-3.5 w-3.5 text-gray-500" />
                        <span>{promise.dueDate ? formatDate(promise.dueDate) : 'No deadline'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Overdue Warning Alert */}
                  {overduePrompt && (
                    <div className="flex items-center space-x-2 rounded-lg bg-amber-950/20 border border-amber-500/20 p-2.5 text-xs text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>{overduePrompt}</span>
                    </div>
                  )}

                  {/* Snooze Datepicker Form */}
                  {isSnoozing && (
                    <div className="space-y-2 p-3 bg-slate-950/60 rounded-lg border border-gray-800 animate-fade-in">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Select New Due Date</p>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={snoozeDate}
                          onChange={(e) => setSnoozeDate(e.target.value)}
                          className="flex-1 rounded-lg bg-slate-900 border border-gray-800 text-xs px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 text-gray-200"
                        />
                        <button
                          onClick={() => handleSnooze(promise._id)}
                          disabled={!snoozeDate}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => {
                            setSnoozePromiseId(null);
                            setSnoozeDate('');
                          }}
                          className="px-2 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs font-semibold transition-all"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="mt-5 pt-4 border-t border-gray-850 flex items-center justify-between gap-2.5">
                  <div className="flex items-center space-x-1.5">
                    {/* Mark Fulfilled */}
                    {promise.status !== 'fulfilled' && (
                      <button
                        onClick={() => handleUpdateStatus(promise._id, 'fulfilled')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-950/50 hover:text-white transition-all text-xs font-semibold"
                        title="Mark as Fulfilled"
                      >
                        Fulfill
                      </button>
                    )}

                    {/* Mark Broken */}
                    {promise.status !== 'broken' && (
                      <button
                        onClick={() => handleUpdateStatus(promise._id, 'broken')}
                        className="px-2.5 py-1.5 rounded-lg bg-red-950/20 border border-red-500/20 text-red-400 hover:bg-red-950/50 hover:text-white transition-all text-xs font-semibold"
                        title="Mark as Broken"
                      >
                        Fail
                      </button>
                    )}

                    {/* Snooze Trigger */}
                    {promise.status !== 'fulfilled' && promise.status !== 'broken' && !isSnoozing && (
                      <button
                        onClick={() => {
                          setSnoozePromiseId(promise._id);
                          setSnoozeDate(promise.dueDate ? new Date(promise.dueDate).toISOString().split('T')[0] : '');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-gray-800 text-gray-300 hover:bg-gray-800 hover:text-white transition-all text-xs font-semibold"
                        title="Snooze / Change Due Date"
                      >
                        Snooze
                      </button>
                    )}
                  </div>

                  <div className="flex items-center space-x-1">
                    {/* View Original Email */}
                    {promise.threadId && (
                      <a
                        href={`https://mail.google.com/mail/u/0/#all/${promise.threadId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-gray-300 hover:bg-gray-900 transition-all"
                        title="Open email thread in Gmail"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}

                    {/* Delete Promise */}
                    <button
                      onClick={() => handleDelete(promise._id)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-950/15 transition-all"
                      title="Delete Promise"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PromiseLedger;
