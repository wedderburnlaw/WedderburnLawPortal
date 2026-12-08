import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../utils/firebase';

export interface DaySchedule {
  isOpen: boolean;
  open: string;
  close: string;
}

export interface AvailabilitySettings {
  sunday: DaySchedule;
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  bookingDuration: number;
  googleCalendarId?: string;
}

export const defaultAvailability: AvailabilitySettings = {
  sunday: { isOpen: false, open: '09:00', close: '17:00' },
  monday: { isOpen: true, open: '09:00', close: '17:00' },
  tuesday: { isOpen: true, open: '09:00', close: '17:00' },
  wednesday: { isOpen: true, open: '09:00', close: '17:00' },
  thursday: { isOpen: true, open: '09:00', close: '17:00' },
  friday: { isOpen: true, open: '09:00', close: '17:00' },
  saturday: { isOpen: false, open: '09:00', close: '17:00' },
  bookingDuration: 60,
};

export interface TimeSlot {
  time: string;
  label: string;
  isBusy: boolean;
}

export function useAvailability(selectedDate: string) {
  const [availability, setAvailability] = useState<AvailabilitySettings>(defaultAvailability);
  const [busySlots, setBusySlots] = useState<{ start: string; end: string }[]>([]);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);

  // 1. Real-time listener for Firestore business hours & availability
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'availability'),
      (docSnap) => {
        if (docSnap.exists()) {
          setAvailability((prev) => ({
            ...prev,
            ...(docSnap.data() as Partial<AvailabilitySettings>),
          }));
        }
      },
      (err) => {
        console.warn('Could not listen to settings/availability:', err);
      }
    );
    return unsub;
  }, []);

  // 2. Fetch busy slots from Google Calendar and Firestore bookings for selected date
  useEffect(() => {
    if (!selectedDate) {
      setBusySlots([]);
      return;
    }

    let isMounted = true;
    const fetchFreeBusy = async () => {
      setIsCheckingAvailability(true);
      try {
        const response = await fetch('/api/calendar/freebusy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: selectedDate }),
        });

        if (response.ok) {
          const data = await response.json();
          if (isMounted) {
            setBusySlots(data.busy || []);
            if (data.availability) {
              setAvailability((prev) => ({ ...prev, ...data.availability }));
            }
          }
        } else {
          if (isMounted) setBusySlots([]);
        }
      } catch (e) {
        console.warn('Freebusy request warning:', e);
        if (isMounted) setBusySlots([]);
      } finally {
        if (isMounted) setIsCheckingAvailability(false);
      }
    };

    fetchFreeBusy();
    return () => {
      isMounted = false;
    };
  }, [selectedDate]);

  // 3. Compute dynamic slots based on actual business hours and calendar busy times
  if (!selectedDate) {
    return {
      availability,
      busySlots,
      isCheckingAvailability: false,
      slots: [] as TimeSlot[],
      isClosed: false,
      dayName: '',
      availableCount: 0,
      businessHours: null as { open: string; close: string } | null,
    };
  }

  const [year, month, day] = selectedDate.split('-').map(Number);
  const dateObj = new Date(year, month - 1, day, 12, 0, 0);
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
  const dayKey = dayNames[dateObj.getDay()];
  const dayName = dayKey.charAt(0).toUpperCase() + dayKey.slice(1);
  const daySchedule = availability[dayKey] || defaultAvailability[dayKey];

  if (!daySchedule || !daySchedule.isOpen) {
    return {
      availability,
      busySlots,
      isCheckingAvailability,
      slots: [] as TimeSlot[],
      isClosed: true,
      dayName,
      availableCount: 0,
      businessHours: null,
    };
  }

  const [openHour, openMin = 0] = (daySchedule.open || '09:00').split(':').map(Number);
  const [closeHour, closeMin = 0] = (daySchedule.close || '17:00').split(':').map(Number);
  const durationMins = availability.bookingDuration || 60;
  const stepMins = Math.min(30, durationMins);

  const openTotalMins = openHour * 60 + openMin;
  const closeTotalMins = closeHour * 60 + closeMin;
  const now = new Date();

  const slots: TimeSlot[] = [];

  // Determine Eastern Time offset dynamically for selected date
  const getEasternTimestamp = (timeStr: string): number => {
    try {
      const testDate = new Date(`${selectedDate}T12:00:00Z`);
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        timeZoneName: 'shortOffset'
      }).formatToParts(testDate);
      const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT-5';
      const offsetMatch = tzPart.match(/GMT([+-]\d+)/);
      const offsetHours = offsetMatch ? parseInt(offsetMatch[1], 10) : -5;
      const offsetStr = `${offsetHours < 0 ? '-' : '+'}${Math.abs(offsetHours).toString().padStart(2, '0')}:00`;
      return new Date(`${selectedDate}T${timeStr}:00${offsetStr}`).getTime();
    } catch {
      return new Date(`${selectedDate}T${timeStr}:00-05:00`).getTime();
    }
  };

  for (let currentMins = openTotalMins; currentMins + durationMins <= closeTotalMins; currentMins += stepMins) {
    const h = Math.floor(currentMins / 60);
    const m = currentMins % 60;
    const timeString = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;

    const slotStart = getEasternTimestamp(timeString);
    const slotEnd = slotStart + durationMins * 60 * 1000;

    // Check if slot is in the past (only affects today)
    const isPast = slotStart <= now.getTime();

    // Check overlap with busy intervals from Google Calendar and booked Firestore slots
    const isOverlapping = busySlots.some((busy) => {
      const bStart = new Date(busy.start).getTime();
      const bEnd = new Date(busy.end).getTime();
      return slotStart < bEnd && slotEnd > bStart;
    });

    const isBusy = isPast || isOverlapping;
    const displayHour = h > 12 ? h - 12 : h === 0 ? 12 : h;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const label = `${displayHour}:${m.toString().padStart(2, '0')} ${ampm}`;

    slots.push({ time: timeString, label, isBusy });
  }

  const availableCount = slots.filter((s) => !s.isBusy).length;

  return {
    availability,
    busySlots,
    isCheckingAvailability,
    slots,
    isClosed: false,
    dayName,
    availableCount,
    businessHours: { open: daySchedule.open, close: daySchedule.close },
  };
}
