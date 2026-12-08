import React from 'react';
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../utils/firebase';
import { authService } from '../services/authService';
import { Lock, LogIn, Mail, KeyRound } from 'lucide-react';
import { AppleIcon } from '../components/Icons';
import { motion, AnimatePresence } from 'motion/react';

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);

  // Email/Password states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [view, setView] = useState<'login' | 'forgot' | 'force_reset'>('login');
  
  // Forced reset state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let mounted = true;
    authService.getRedirectAuthResult().then(async (result) => {
      if (result && result.user && mounted) {
        const searchParams = new URLSearchParams(location.search);
        const returnTo = searchParams.get('returnTo');
        const emailLower = result.user.email?.toLowerCase() || '';
        const adminData = await authService.getAdminData(emailLower);
        if (!adminData) {
          navigate(returnTo || '/portal/dashboard');
        } else {
          const updateData: any = { requiresPasswordChange: false };
          if (result.user.photoURL) updateData.photoURL = result.user.photoURL;
          await setDoc(doc(db, 'admins', emailLower), updateData, { merge: true });
          navigate(returnTo || '/dashboard');
        }
      }
    }).catch((err) => {
      if (mounted) setError('Failed to complete login: ' + (err.message || ''));
    });

    const unsubscribe = authService.onAuthStateChange(async (user) => {
      if (user && mounted) {
        if (!user.email) {
          setLoading(false);
          return;
        }
        try {
          const searchParams = new URLSearchParams(location.search);
          const returnTo = searchParams.get('returnTo');
          
          const adminData = await authService.getAdminData(user.email.toLowerCase());
          if (adminData) {
            if (adminData.requiresPasswordChange) {
              setView('force_reset');
              setLoading(false);
            } else {
              navigate(returnTo || '/dashboard');
            }
          } else {
            // User is authenticated but NOT an admin. They are a customer.
            // Redirect them to the customer portal instead of signing them out.
            navigate(returnTo || '/portal/dashboard');
          }
        } catch (err) {
          console.error("Auth check failed:", err);
          setLoading(false);
        }
      } else {
        if (mounted) setLoading(false);
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [navigate]);

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await authService.signInWithGoogle();
      if (!result || !result.user) return;
      const emailLower = result.user.email!.toLowerCase();
      const adminData = await authService.getAdminData(emailLower);
      
      if (!adminData) {
        // User is a customer, redirect them to the customer portal
        const searchParams = new URLSearchParams(location.search);
        const returnTo = searchParams.get('returnTo');
        navigate(returnTo || '/portal/dashboard');
      } else {
        // Save the Google Profile photo to their account if it exists
        // Also, since they verified their identity via Google, clear the temporary password requirement
        const updateData: any = { requiresPasswordChange: false };
        if (result.user.photoURL) {
          updateData.photoURL = result.user.photoURL;
        }
        
        await setDoc(doc(db, 'admins', emailLower), updateData, { merge: true });
        
        const searchParams = new URLSearchParams(location.search);
        const returnTo = searchParams.get('returnTo');
        navigate(returnTo || '/dashboard');
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setError('Failed to authenticate: ' + (err.message || ''));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await authService.signInWithApple();
      if (!result || !result.user) return;
      const emailLower = result.user.email!.toLowerCase();
      const adminData = await authService.getAdminData(emailLower);
      
      if (!adminData) {
        // User is a customer, redirect them to the customer portal
        const searchParams = new URLSearchParams(location.search);
        const returnTo = searchParams.get('returnTo');
        navigate(returnTo || '/portal/dashboard');
      } else {
        // Save the profile photo to their account if it exists
        // Also, since they verified their identity via Apple, clear the temporary password requirement
        const updateData: any = { requiresPasswordChange: false };
        if (result.user.photoURL) {
          updateData.photoURL = result.user.photoURL;
        }
        
        await setDoc(doc(db, 'admins', emailLower), updateData, { merge: true });
        
        const searchParams = new URLSearchParams(location.search);
        const returnTo = searchParams.get('returnTo');
        navigate(returnTo || '/dashboard');
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setError('Failed to sign in with Apple: ' + (err.message || ''));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setError('');
    setLoading(true);
    try {
      await authService.loginWithEmail(email.trim(), password);
      // onAuthStateChanged will handle the redirect or forced reset
    } catch (err: any) {
      if (err.code === 'auth/account-exists-with-different-credential') {
        setError('An account already exists with the same email address but different sign-in credentials. Sign in using Google.');
      } else {
        setError('Invalid email or password.');
      }
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Please enter your email address above first.');
      return;
    }
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await authService.resetPassword(email.trim());
      setSuccess('Password reset email sent! Check your inbox.');
      setTimeout(() => { setView('login'); setSuccess(''); }, 3000);
    } catch (err: any) {
      setError('Failed to send reset email: ' + err.message);
    }
    setLoading(false);
  };

  const handleForceReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await authService.changePassword(auth.currentUser!, newPassword);
      await setDoc(doc(db, 'admins', auth.currentUser!.email!.toLowerCase()), {
        requiresPasswordChange: false
      }, { merge: true });
      const searchParams = new URLSearchParams(location.search);
      const returnTo = searchParams.get('returnTo');
      navigate(returnTo || '/dashboard');
    } catch (err: any) {
      if (err.code === 'auth/requires-recent-login') {
        setError('Session expired. Please reload and log in again.');
      } else {
        setError('Failed to update password: ' + err.message);
      }
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-surface-950 flex items-center justify-center text-primary-500">Authenticating...</div>;
  }

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.05)_0,rgba(24,24,27,1)_100%)] pointer-events-none"></div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-surface-900/60 backdrop-blur-xl border border-surface-800 rounded-3xl p-6 sm:p-8 relative z-10 shadow-2xl"
      >
        <div className="w-16 h-16 rounded-2xl bg-surface-800 flex items-center justify-center mx-auto mb-6 shadow-inner">
          <Lock className="w-8 h-8 text-primary-500" />
        </div>
        
        {view === 'force_reset' ? (
          <>
            <h2 className="text-2xl font-bold text-center text-primary-500 mb-2">Change Password</h2>
            <p className="text-surface-400 text-center mb-6 text-sm">For security, you must choose a new password before accessing the dashboard.</p>
            
            {error && <div className="bg-red-500/10 text-red-400 p-3 rounded-xl text-sm mb-4">{error}</div>}
            
            <form onSubmit={handleForceReset} className="space-y-4">
              <div>
                <input 
                  type="password" 
                  placeholder="New Password (min 6 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                  required
                />
              </div>
              <div>
                <input 
                  type="password" 
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-primary-500/20"
              >
                <KeyRound className="w-5 h-5" /> Save Password
              </button>
            </form>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-center text-surface-100 mb-2">Restricted Access</h2>
            <p className="text-surface-400 text-center mb-8">Admin Dashboard Authentication</p>

            {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm mb-6 text-center">{error}</div>}
            {success && <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-xl text-sm mb-6 text-center">{success}</div>}

            <AnimatePresence mode="wait">
              {view === 'login' ? (
                <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <form onSubmit={handleEmailLogin} className="space-y-4 mb-6">
                    <div>
                      <input 
                        type="email" 
                        placeholder="Email Address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <input 
                        type="password" 
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        required
                      />
                    </div>
                    
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setView('forgot')} className="text-primary-500 text-sm hover:underline">Forgot password?</button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-surface-800 hover:bg-surface-700 text-surface-100 font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all border border-surface-700"
                    >
                      <Mail className="w-5 h-5" /> Sign In with Email
                    </button>
                  </form>

                  <div className="relative flex items-center justify-center my-6">
                    <div className="absolute border-t border-surface-800 w-full"></div>
                    <span className="relative bg-surface-900/60 px-4 text-xs font-medium text-surface-500">OR</span>
                  </div>

                  <button
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    type="button"
                    className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all disabled:opacity-50 group mb-3"
                  >
                    <LogIn className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    Sign In with Google
                  </button>

                  <button
                    onClick={handleAppleLogin}
                    disabled={loading}
                    type="button"
                    className="w-full bg-surface-50 hover:bg-surface-200 text-surface-900 font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all disabled:opacity-50 group"
                  >
                    <AppleIcon className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
                    Sign In with Apple
                  </button>
                </motion.div>
              ) : (
                <motion.div key="forgot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <form onSubmit={handleForgotPassword} className="space-y-4 mb-6">
                    <div>
                      <input 
                        type="email" 
                        placeholder="Email Address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-surface-800 hover:bg-surface-700 text-surface-100 font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all border border-surface-700"
                    >
                      <Mail className="w-5 h-5" /> Send Reset Link
                    </button>
                    <button type="button" onClick={() => setView('login')} className="w-full text-surface-500 text-sm hover:text-surface-300 mt-2">
                      Back to Login
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        <button
          onClick={() => navigate('/')}
          className="w-full mt-4 bg-transparent hover:bg-surface-800/50 text-surface-400 font-medium py-4 rounded-xl transition-colors"
        >
          Return to Home
        </button>
      </motion.div>
    </div>
  );
}
