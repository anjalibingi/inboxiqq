import { useState, useEffect } from 'react';
import Dashboard from './pages/Dashboard';
import { Mail, Sparkles, AlertCircle } from 'lucide-react';
import axios from 'axios';

const BACKEND_URL = 'http://localhost:5000';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');


  // Check URL for OAuth callback parameters
  useEffect(() => {
    const handleOAuthCallback = () => {
      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get('token');
      
      if (urlToken) {
        localStorage.setItem('token', urlToken);
        setToken(urlToken);
        // Clean URL query parameters
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      
      // Also check if developer mock login is suggested
      if (params.get('mock') === 'true') {
        console.log('Mock login mode suggested');
      }
    };

    handleOAuthCallback();
  }, []);

  // Fetch logged-in user profile if token is available
  useEffect(() => {
    const fetchProfile = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const res = await axios.get(`${BACKEND_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUser(res.data);
        setError('');
      } catch (err) {
        console.error('Failed to fetch user profile:', err);
        // If unauthorized, clear the token
        if (err.response && err.response.status === 401) {
          handleLogout();
        } else {
          setError('Could not connect to server.');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [token]);

  function handleLogout() {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
  }

  const handleGoogleLogin = () => {
    // Redirect browser to backend Google OAuth redirect route
    window.location.href = `${BACKEND_URL}/auth/google`;
  };

  const handleMockLogin = async () => {
    try {
      setLoading(true);
      const res = await axios.post(`${BACKEND_URL}/api/auth/mock-login`, {
        email: 'student.inboxiq@university.edu'
      });
      const mockToken = res.data.token;
      localStorage.setItem('token', mockToken);
      setToken(mockToken);
      setError('');
    } catch (err) {
      console.error('Mock login error:', err);
      setError('Mock login failed. Make sure the backend server is running.');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !user && token) {
    return (
      <div className="flex h-screen items-center justify-center bg-darkBg text-gray-200">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-sm font-medium tracking-wide">Syncing session...</p>
        </div>
      </div>
    );
  }

  // Render Dashboard if logged in
  if (token && user) {
    return (
      <Dashboard 
        token={token} 
        user={user} 
        onLogout={handleLogout} 
        backendUrl={BACKEND_URL}
      />
    );
  }

  // Render Login screen if not logged in
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      {/* Background glow ornaments */}
      <div className="absolute top-1/4 left-1/4 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600 opacity-20 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 h-96 w-96 translate-x-1/2 translate-y-1/2 rounded-full bg-purple-600 opacity-15 blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md animate-fade-in">
        <div className="glass-card rounded-2xl p-8 text-center border border-indigo-500/10">
          
          {/* Logo */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-400 mb-6">
            <Mail className="h-8 w-8" />
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight mb-2">
            Inbox<span className="gradient-text font-black">IQ</span>
          </h1>
          <p className="text-sm text-gray-400 mb-8 max-w-xs mx-auto">
            AI-powered student email organization. Smart parsing, category filters, and deadlines tracking.
          </p>

          {error && (
            <div className="flex items-center space-x-2 rounded-lg bg-red-950/40 border border-red-500/20 p-3 text-left text-xs text-red-400 mb-6">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <button
              onClick={handleGoogleLogin}
              className="glow-btn flex w-full items-center justify-center space-x-3 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 transition-all duration-200"
            >
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" width="24" height="24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Connect Gmail Account</span>
            </button>

            <div className="relative my-6 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-800"></div>
              </div>
              <span className="relative bg-[#111625] px-3 text-xs uppercase tracking-wider text-gray-500">
                Or Developer Bypass
              </span>
            </div>

            <button
              onClick={handleMockLogin}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-gray-800 hover:bg-gray-700/80 border border-gray-700/50 px-5 py-3.5 text-sm font-semibold text-gray-200 transition-all duration-200"
            >
              <Sparkles className="h-4 w-4 text-indigo-400" />
              <span>Simulate Student Dashboard (Mock Mode)</span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-500">
          InboxIQ uses secure Google OAuth authentication. We only request read-only access to analyze and organize your emails.
        </p>
      </div>
    </div>
  );
}

export default App;
