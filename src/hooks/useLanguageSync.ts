import { useState, useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { authService } from '../services/authService';

export function useLanguageSync() {
  const [currentLang, setCurrentLang] = useState<string>('en');
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);

  // Read googtrans cookie
  const getCookie = (name: string) => {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    if (match) return match[2];
    return null;
  };

  const setCookie = (name: string, value: string) => {
    if (value === '') {
      const baseDomain = window.location.hostname.replace(/^www\./, '');
      const domains = [window.location.hostname, `.${window.location.hostname}`, `.${baseDomain}`, baseDomain];
      
      domains.forEach(domain => {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${domain}`;
      });
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;`;
      return;
    }
    
    document.cookie = `${name}=${value};path=/;domain=${window.location.hostname}`;
    document.cookie = `${name}=${value};path=/;domain=.${window.location.hostname.replace(/^www\./, '')}`;
    document.cookie = `${name}=${value};path=/;`;
  };

  useEffect(() => {
    // Initial check of cookie
    const cookie = getCookie('googtrans');
    if (cookie) {
      const lang = cookie.split('/').pop();
      if (lang) setCurrentLang(lang);
    } else {
      setCurrentLang('en');
    }

    const unsubscribe = authService.onAuthStateChange(async (user) => {
      if (user && user.email) {
        const emailLower = user.email.toLowerCase();
        setCurrentUserEmail(emailLower);
        
        try {
          const customerDoc = await getDoc(doc(db, 'pos_customers', emailLower));
          if (customerDoc.exists()) {
            const data = customerDoc.data();
            if (data.preferredLanguage) {
              const currentCookie = getCookie('googtrans');
              const targetCookie = data.preferredLanguage === 'en' ? null : `/en/${data.preferredLanguage}`;
              
              if ((data.preferredLanguage === 'en' && currentCookie) || 
                  (data.preferredLanguage !== 'en' && currentCookie !== targetCookie)) {
                  
                // Prevent infinite reload loops by checking sessionStorage
                const lastAttempt = sessionStorage.getItem('lang_sync_attempt');
                const attemptValue = data.preferredLanguage === 'en' ? 'clear' : targetCookie;
                
                if (lastAttempt !== attemptValue) {
                  if (data.preferredLanguage === 'en') {
                    setCookie('googtrans', '');
                  } else {
                    setCookie('googtrans', targetCookie as string);
                  }
                  sessionStorage.setItem('lang_sync_attempt', attemptValue || 'clear');
                  setCurrentLang(data.preferredLanguage);
                  window.location.reload(); // Reload to apply new language
                } else {
                  console.warn("Language cookie sync failed. Skipping reload to prevent loop.");
                  setCurrentLang(data.preferredLanguage);
                }
              } else {
                setCurrentLang(data.preferredLanguage);
                sessionStorage.removeItem('lang_sync_attempt'); // Clear flag on success
              }
            }
          }
        } catch (err) {
          console.error("Error fetching language preference", err);
        }
      } else {
        setCurrentUserEmail(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const changeLanguage = async (lang: string) => {
    if (lang === 'en') {
      setCookie('googtrans', '');
    } else {
      setCookie('googtrans', `/en/${lang}`);
    }
    
    setCurrentLang(lang);

    if (currentUserEmail) {
      try {
        await setDoc(doc(db, 'pos_customers', currentUserEmail), {
          preferredLanguage: lang
        }, { merge: true });
      } catch (err) {
        console.error("Error saving language preference", err);
      }
    }

    // Trigger translate without full reload if possible, otherwise reload
    window.location.reload();
  };

  return { currentLang, changeLanguage };
}
