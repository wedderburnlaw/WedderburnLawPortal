import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signInWithPopup, 
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  onAuthStateChanged,
  sendEmailVerification,
  signOut
} from 'firebase/auth';
import { auth } from '../utils/firebase';
import { authService } from '../services/authService';
import { customerService } from '../services/customerService';
import { Mail, Smartphone, ArrowRight, ShieldCheck, Github, Home, ArrowLeft } from 'lucide-react';
import { siteConfig } from '../siteConfig';
import { AppleIcon } from '../components/Icons';
import { PortalLoginCardView } from '../views/portal/PortalLoginCardView';

export function PortalLogin() {
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(window.location.search);
  const returnTo = searchParams.get('returnTo') || '/portal';
  const initialMode = searchParams.get('mode');
  const initialEmail = searchParams.get('email') || '';
  const hasAttemptedLogin = useRef(false);
  const [method, setMethod] = useState<'select' | 'email' | 'register' | 'phone'>(
    initialMode === 'register' ? 'register' : initialMode === 'email' ? 'email' : 'select'
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Email/Username state
  const [identifier, setIdentifier] = useState(initialEmail); // Holds either email or username for login
  const [email, setEmail] = useState(initialEmail); // Used for registration
  const [username, setUsername] = useState(''); // Used for registration
  const [password, setPassword] = useState('');

  // Phone state
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  useEffect(() => {
    let mounted = true;
    authService.getRedirectAuthResult().then(async (result) => {
      if (result && result.user && mounted) {
        hasAttemptedLogin.current = true;
        setIsLoading(true);
        try {
          const { isNewUser } = await customerService.syncCustomerProfile(result.user);
          if (isNewUser) {
            navigate(`/welcome?returnTo=${encodeURIComponent(returnTo)}`);
          } else {
            navigate(returnTo);
          }
        } catch (err: any) {
          console.error("Redirect login sync failed:", err);
          setError(err.message || 'Failed to complete login');
        } finally {
          if (mounted) setIsLoading(false);
        }
      }
    }).catch((err) => {
      if (mounted) setError(err.message || 'Redirect login failed');
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user && !hasAttemptedLogin.current && mounted) {
        try {
          const { isNewUser } = await customerService.syncCustomerProfile(user);
          if (isNewUser) {
            navigate(`/welcome?returnTo=${encodeURIComponent(returnTo)}`);
          } else {
            navigate(returnTo);
          }
        } catch (err) {
          navigate(returnTo);
        }
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [navigate, returnTo]);

  useEffect(() => {
    if (method === 'phone' && !window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible'
      });
    }
  }, [method]);

  const handleGoogleLogin = async () => {
    hasAttemptedLogin.current = true;
    setIsLoading(true);
    setError('');
    try {
      const result = await authService.signInWithGoogle();
      if (result) {
        const { isNewUser } = await customerService.syncCustomerProfile(result.user);
        if (isNewUser) {
          navigate(`/welcome?returnTo=${encodeURIComponent(returnTo)}`);
        } else {
          navigate(returnTo);
        }
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        console.error(err);
        setError(err.message || 'Failed to sign in with Google');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    hasAttemptedLogin.current = true;
    const loginIdentifier = identifier.trim().toLowerCase();
    
    if (loginIdentifier.endsWith('@gmail.com')) {
      setError('For Gmail addresses, please go back and use the "Continue with Google" button.');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      let targetEmail = loginIdentifier;
      
      // If it doesn't look like an email, try looking it up as a username
      if (!loginIdentifier.includes('@')) {
        const foundEmail = await customerService.getEmailByUsername(loginIdentifier);
        if (foundEmail) {
          targetEmail = foundEmail;
        } else {
          throw new Error('Username not found');
        }
      }

      const result = await authService.loginWithEmail(targetEmail, password);
      
      if (!result.user.emailVerified) {
        // Sign them out immediately
        await signOut(auth);
        setError('Please verify your email address before logging in. Check your inbox for the verification link.');
        setIsLoading(false);
        return;
      }

      const { isNewUser } = await customerService.syncCustomerProfile(result.user);
      if (isNewUser) {
        navigate(`/welcome?returnTo=${encodeURIComponent(returnTo)}`);
      } else {
        navigate(returnTo);
      }
    } catch (err: any) {
      if (err.message === 'Username not found' || err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.message.includes('invalid-credential')) {
        setError('Invalid login credentials. Please try again or create an account.');
      } else {
        setError(err.message || 'Invalid email or password');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim().toLowerCase().endsWith('@gmail.com')) {
      setError('For Gmail addresses, please go back and use the "Continue with Google" button.');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      if (username) {
        const isAvailable = await customerService.checkUsernameAvailability(username);
        if (!isAvailable) {
          setError('That username is already taken. Please choose another one.');
          setIsLoading(false);
          return;
        }
      }

      const result = await createUserWithEmailAndPassword(auth, email, password);
      
      // Send verification email
      await sendEmailVerification(result.user);
      
      await customerService.syncCustomerProfile(result.user, username);
      
      // Force logout so they must verify
      await signOut(auth);
      
      setMethod('email');
      setError('');
      alert('Account created! Please check your email inbox to verify your address before logging in.');
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const appVerifier = window.recaptchaVerifier;
      const formattedPhone = phone.startsWith('+') ? phone : `+1${phone.replace(/\D/g, '')}`;
      const result = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(result);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to send SMS code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    
    hasAttemptedLogin.current = true;
    setIsLoading(true);
    setError('');
    try {
      const result = await confirmationResult.confirm(otp);
      const { isNewUser } = await customerService.syncCustomerProfile(result.user);
      if (isNewUser) {
        navigate(`/welcome?returnTo=${encodeURIComponent(returnTo)}`);
      } else {
        navigate(returnTo);
      }
    } catch (err: any) {
      setError(err.message || 'Invalid verification code');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PortalLoginCardView
      siteName={siteConfig.name}
      method={method}
      onSetMethod={setMethod}
      isLoading={isLoading}
      error={error}
      identifier={identifier}
      onIdentifierChange={setIdentifier}
      email={email}
      onEmailChange={setEmail}
      username={username}
      onUsernameChange={setUsername}
      password={password}
      onPasswordChange={setPassword}
      phone={phone}
      onPhoneChange={setPhone}
      otp={otp}
      onOtpChange={setOtp}
      hasConfirmationResult={!!confirmationResult}
      onResetPhone={() => {
        setConfirmationResult(null);
        setOtp('');
      }}
      onGoogleLogin={handleGoogleLogin}
      onAppleLogin={async () => {
        hasAttemptedLogin.current = true;
        setIsLoading(true);
        setError('');
        try {
          const result = await authService.signInWithApple();
          if (result) {
            const { isNewUser } = await customerService.syncCustomerProfile(result.user);
            if (isNewUser) {
              navigate(`/welcome?returnTo=${encodeURIComponent(returnTo)}`);
            } else {
              navigate(returnTo);
            }
          }
        } catch (err: any) {
          console.error(err);
          setError(err.message || 'Failed to sign in with Apple');
        } finally {
          setIsLoading(false);
        }
      }}
      onEmailLogin={handleEmailLogin}
      onRegister={handleRegister}
      onSendOtp={handleSendOtp}
      onVerifyOtp={handleVerifyOtp}
    />
  );
}

declare global {
  interface Window {
    recaptchaVerifier: any;
  }
}
