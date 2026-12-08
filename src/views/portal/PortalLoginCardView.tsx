import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { AppleIcon } from '../../components/Icons';

interface PortalLoginCardViewProps {
  siteName: string;
  method: 'select' | 'email' | 'register' | 'phone';
  onSetMethod: (method: 'select' | 'email' | 'register' | 'phone') => void;
  isLoading: boolean;
  error: string;
  identifier: string;
  onIdentifierChange: (val: string) => void;
  email: string;
  onEmailChange: (val: string) => void;
  username: string;
  onUsernameChange: (val: string) => void;
  password: string;
  onPasswordChange: (val: string) => void;
  phone: string;
  onPhoneChange: (val: string) => void;
  otp: string;
  onOtpChange: (val: string) => void;
  hasConfirmationResult: boolean;
  onResetPhone: () => void;
  onGoogleLogin: () => void;
  onAppleLogin: () => void;
  onEmailLogin: (e: React.FormEvent) => void;
  onRegister: (e: React.FormEvent) => void;
  onSendOtp: (e: React.FormEvent) => void;
  onVerifyOtp: (e: React.FormEvent) => void;
}

export function PortalLoginCardView({
  siteName,
  method,
  onSetMethod,
  isLoading,
  error,
  identifier,
  onIdentifierChange,
  email,
  onEmailChange,
  username,
  onUsernameChange,
  password,
  onPasswordChange,
  phone,
  onPhoneChange,
  otp,
  onOtpChange,
  hasConfirmationResult,
  onResetPhone,
  onGoogleLogin,
  onAppleLogin,
  onEmailLogin,
  onRegister,
  onSendOtp,
  onVerifyOtp,
}: PortalLoginCardViewProps) {
  return (
    <div className="min-h-screen bg-surface-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-900/80 hover:bg-surface-800 border border-surface-800 text-xs font-semibold text-surface-400 hover:text-white transition-colors shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-primary-400" />
            <span>Back to Homepage</span>
          </Link>
        </div>
        <Link to="/" className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-surface-900 border border-surface-800 flex items-center justify-center shadow-xl">
            <span className="text-3xl font-bold bg-gradient-to-br from-primary-400 to-primary-600 bg-clip-text text-transparent">
              {siteName}
            </span>
          </div>
        </Link>
        <h2 className="mt-2 text-center text-3xl font-extrabold text-surface-50">
          Client Portal
        </h2>
        <p className="mt-2 text-center text-sm text-surface-400">
          Sign in to view your loyalty points and order history
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="bg-surface-900/50 backdrop-blur-xl py-8 px-4 shadow-2xl sm:rounded-3xl sm:px-10 border border-surface-800">
          
          {error && (
            <div className="mb-6 bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {method === 'select' && (
            <div className="space-y-4">
              <button
                onClick={onGoogleLogin}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-4 rounded-xl bg-white hover:bg-gray-50 text-gray-900 font-semibold transition-colors disabled:opacity-50"
              >
                <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
                Continue with Google
              </button>

              <button
                onClick={onAppleLogin}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-4 rounded-xl bg-black hover:bg-zinc-900 text-white font-semibold transition-colors disabled:opacity-50 mt-3"
              >
                <AppleIcon className="w-5 h-5" />
                Continue with Apple
              </button>

              <div className="mt-6 flex flex-col gap-3">
                <button
                  onClick={() => onSetMethod('email')}
                  className="w-full text-sm text-surface-400 hover:text-surface-200 transition-colors py-2 border border-surface-800 rounded-xl hover:bg-surface-800/50"
                >
                  Sign In with Email / Username
                </button>
                <button
                  onClick={() => onSetMethod('register')}
                  className="w-full text-sm text-surface-400 hover:text-primary-400 transition-colors py-2 border border-surface-800 rounded-xl hover:bg-surface-800/50"
                >
                  Create a New Account
                </button>
              </div>
            </div>
          )}

          {method === 'register' && (
            <form onSubmit={onRegister} className="space-y-6" autoComplete="on">
              <div>
                <label htmlFor="reg-username" className="block text-sm font-medium text-surface-300">Username (Optional)</label>
                <div className="mt-1">
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => onUsernameChange(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())}
                    className="appearance-none block w-full px-4 py-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    placeholder="cooluser123"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-surface-300">Email address</label>
                <div className="mt-1">
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => onEmailChange(e.target.value)}
                    className="appearance-none block w-full px-4 py-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-surface-300">Password</label>
                <div className="mt-1">
                  <input
                    id="reg-password"
                    name="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => onPasswordChange(e.target.value)}
                    className="appearance-none block w-full px-4 py-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    minLength={6}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-surface-900 bg-primary-500 hover:bg-primary-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 focus:ring-offset-surface-900 transition-all disabled:opacity-50"
              >
                {isLoading ? 'Creating Account...' : 'Create Account'}
              </button>

              <button
                type="button"
                onClick={() => onSetMethod('select')}
                className="w-full text-sm text-surface-400 hover:text-surface-200 text-center"
              >
                ← Back to all options
              </button>
            </form>
          )}

          {method === 'email' && (
            <form onSubmit={onEmailLogin} className="space-y-6" autoComplete="on">
              <div>
                <label htmlFor="login-identifier" className="block text-sm font-medium text-surface-300">Email or Username</label>
                <div className="mt-1">
                  <input
                    id="login-identifier"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => onIdentifierChange(e.target.value)}
                    className="appearance-none block w-full px-4 py-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    placeholder="you@example.com or username"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-surface-300">Password</label>
                <div className="mt-1">
                  <input
                    id="login-password"
                    name="current-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => onPasswordChange(e.target.value)}
                    className="appearance-none block w-full px-4 py-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-surface-900 bg-primary-500 hover:bg-primary-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 focus:ring-offset-surface-900 transition-all disabled:opacity-50"
              >
                {isLoading ? 'Signing In...' : 'Sign In'}
              </button>

              <button
                type="button"
                onClick={() => onSetMethod('select')}
                className="w-full text-sm text-surface-400 hover:text-surface-200 text-center"
              >
                ← Back to all login options
              </button>
            </form>
          )}

          {method === 'phone' && !hasConfirmationResult && (
            <form onSubmit={onSendOtp} className="space-y-6" autoComplete="on">
              <div>
                <label htmlFor="login-phone" className="block text-sm font-medium text-surface-300">Phone Number</label>
                <div className="mt-1">
                  <input
                    id="login-phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => onPhoneChange(e.target.value)}
                    className="appearance-none block w-full px-4 py-3 bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    placeholder="(555) 555-5555"
                  />
                </div>
              </div>

              <div id="recaptcha-container"></div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-surface-900 bg-primary-500 hover:bg-primary-400 transition-all disabled:opacity-50"
              >
                {isLoading ? 'Sending Code...' : 'Send SMS Code'}
              </button>

              <button
                type="button"
                onClick={() => onSetMethod('select')}
                className="w-full text-sm text-surface-400 hover:text-surface-200 text-center"
              >
                ← Back to all login options
              </button>
            </form>
          )}

          {method === 'phone' && hasConfirmationResult && (
            <form onSubmit={onVerifyOtp} className="space-y-6" autoComplete="on">
              <div>
                <label htmlFor="login-otp" className="block text-sm font-medium text-surface-300">Verification Code</label>
                <div className="mt-1">
                  <input
                    id="login-otp"
                    name="one-time-code"
                    type="text"
                    autoComplete="one-time-code"
                    required
                    value={otp}
                    onChange={(e) => onOtpChange(e.target.value)}
                    className="appearance-none block w-full px-4 py-3 text-center tracking-[0.5em] text-2xl bg-surface-950 border border-surface-800 rounded-xl text-surface-100 placeholder-surface-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                    placeholder="123456"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-surface-900 bg-primary-500 hover:bg-primary-400 transition-all disabled:opacity-50"
              >
                {isLoading ? 'Verifying...' : 'Verify & Sign In'}
              </button>

              <button
                type="button"
                onClick={onResetPhone}
                className="w-full text-sm text-surface-400 hover:text-surface-200 text-center"
              >
                ← Use a different phone number
              </button>
            </form>
          )}
        </div>

        {/* Staff & Owner Direct Link */}
        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-surface-500 hover:text-amber-400 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Staff & Owner Sign In →</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
