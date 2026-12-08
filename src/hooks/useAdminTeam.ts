import { useState, useEffect } from 'react';
import { teamService } from '../services/teamService';

export function useAdminTeam(adminEmail: string | undefined) {
  const [teamMembers, setTeamMembers] = useState<any[]>([]);

  useEffect(() => {
    if (!adminEmail) return;
    const unsubscribe = teamService.listenToTeamMembers(setTeamMembers);
    return () => unsubscribe();
  }, [adminEmail]);

  return { teamMembers };
}
