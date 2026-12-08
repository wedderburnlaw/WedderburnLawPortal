import { onAuthStateChanged, signOut, GoogleAuthProvider, OAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, updatePassword } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../utils/firebase';

export const authService = {
  // Listen to auth state changes
  onAuthStateChange: (callback: (user: any) => void) => {
    return onAuthStateChanged(auth, callback);
  },

  // Get redirect authentication result (for mobile redirect logins)
  getRedirectAuthResult: () => {
    return getRedirectResult(auth);
  },

  // Login with Google
  signInWithGoogle: async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      return await signInWithPopup(auth, provider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return null;
      }
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw err;
    }
  },

  // Login with Apple
  signInWithApple: async () => {
    const provider = new OAuthProvider('apple.com');
    try {
      return await signInWithPopup(auth, provider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return null;
      }
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw err;
    }
  },

  // Login with Email
  loginWithEmail: (email: string, pass: string) => {
    return signInWithEmailAndPassword(auth, email, pass);
  },

  // Reset Password
  resetPassword: (email: string) => {
    return sendPasswordResetEmail(auth, email);
  },

  // Update Password for current user
  changePassword: (user: any, newPass: string) => {
    return updatePassword(user, newPass);
  },

  // Logout
  logout: async (email?: string) => {
    if (email) {
      await authService.updateAdminPresence(email, 'offline');
    }
    return signOut(auth);
  },

  // Get admin document from DB
  getAdminData: async (email: string) => {
    const adminDoc = await getDoc(doc(db, 'admins', email));
    if (adminDoc.exists()) {
      return adminDoc.data();
    }
    return null;
  },

  // Get custom role by ID
  getRoleData: async (roleId: string) => {
    const roleDoc = await getDoc(doc(db, 'roles', roleId));
    if (roleDoc.exists()) {
      return { id: roleDoc.id, ...roleDoc.data() };
    }
    return null;
  },

  // Update Admin presence
  updateAdminPresence: async (email: string, status: 'online' | 'away' | 'offline') => {
    return setDoc(doc(db, 'admins', email), { 
      status, 
      lastActive: serverTimestamp() 
    }, { merge: true });
  }
};
