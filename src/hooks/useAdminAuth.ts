import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { CustomRole } from '../modules/dashboard/SettingsModule'; // Ensure you import CustomRole from where it is defined

export function useAdminAuth() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [adminRole, setAdminRole] = useState<'owner' | CustomRole | null>(null);
  const [adminName, setAdminName] = useState('Admin');
  const [adminEmail, setAdminEmail] = useState('');
  
  const lastActivityRef = useRef<number>(Date.now());
  const initialLoadRef = useRef(true);

  useEffect(() => {
    let presenceInterval: any;
    
    const unsubscribeAuth = authService.onAuthStateChange(async (user) => {
      if (!user) { navigate('/'); return; }
      
      const email = user.email?.toLowerCase();
      if (!email) { navigate('/'); return; }

      try {
        const adminData = await authService.getAdminData(email);
        if (adminData) {
          const roleId = adminData.role || 'staff';
          
          if (roleId === 'owner') {
            setAdminRole('owner');
          } else {
            const roleData = await authService.getRoleData(roleId);
            if (roleData) {
              setAdminRole(roleData as CustomRole);
            } else {
              setAdminRole(null);
            }
          }

          setAdminName(adminData.displayName || 'Admin');
          setAdminEmail(email);
          setLoading(false);

          let currentStatus = 'online';

          const updatePresence = (status: 'online' | 'away' | 'offline') => {
            if (currentStatus !== status) {
              currentStatus = status;
              authService.updateAdminPresence(email, status);
            }
          };

          const updateActivity = () => { lastActivityRef.current = Date.now(); };
          
          const handleVisibilityChange = () => {
            if (document.hidden) {
              updatePresence('away');
            } else {
              updatePresence('online');
              updateActivity();
            }
          };

          const handleFocusBlur = (e: FocusEvent) => {
            const status = e.type === 'focus' ? 'online' : 'away';
            updatePresence(status);
            if (status === 'online') updateActivity();
          };

          window.addEventListener('mousemove', updateActivity);
          window.addEventListener('keydown', updateActivity);
          document.addEventListener('visibilitychange', handleVisibilityChange);
          window.addEventListener('focus', handleFocusBlur);
          window.addEventListener('blur', handleFocusBlur);

          presenceInterval = setInterval(() => {
            const idleTimeMs = Date.now() - lastActivityRef.current;
            if (idleTimeMs > 5 * 60 * 1000) {
              updatePresence('away');
            }
          }, 60000);

          if (initialLoadRef.current) {
            authService.updateAdminPresence(email, 'online'); // Force initial write
            initialLoadRef.current = false;
          }

        } else {
          // If they aren't in admins, they might be a customer trying to log in via admin link
          navigate('/portal/dashboard');
        }
      } catch (error) {
        console.error("Auth error", error);
        navigate('/');
      }
    });

    return () => {
      unsubscribeAuth();
      if (presenceInterval) clearInterval(presenceInterval);
    };
  }, [navigate]);

  const handleLogout = async () => {
    await authService.logout(adminEmail);
    navigate('/');
  };

  return {
    loading,
    adminRole,
    adminName,
    adminEmail,
    handleLogout,
    setAdminName
  };
}
