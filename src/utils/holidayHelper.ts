export interface HolidayDefinition {
  id: string;
  name: string;
  emoji: string;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  day?: number; // Fixed day of month if applicable
  calculateDate?: (year: number) => Date; // Dynamic calculation (e.g. Thanksgiving, Memorial Day)
  defaultGoal: 'gratitude' | 'promotion' | 'check_in';
  defaultNote: string;
}

// Helpers for dynamic US / Western holidays
function getNthDayOfWeek(year: number, month: number, dayOfWeek: number, n: number): Date {
  const firstDay = new Date(year, month, 1);
  let offset = dayOfWeek - firstDay.getDay();
  if (offset < 0) offset += 7;
  return new Date(year, month, 1 + offset + (n - 1) * 7);
}

function getLastDayOfWeek(year: number, month: number, dayOfWeek: number): Date {
  const lastDay = new Date(year, month + 1, 0);
  let offset = lastDay.getDay() - dayOfWeek;
  if (offset < 0) offset += 7;
  return new Date(year, month, lastDay.getDate() - offset);
}

export const ANNUAL_HOLIDAYS: HolidayDefinition[] = [
  {
    id: 'new_year',
    name: "New Year's Day",
    emoji: '🎉',
    month: 0,
    day: 1,
    defaultGoal: 'check_in',
    defaultNote: "Wishing you a wonderful and safe New Year! Hope it brings you and your family happiness and great times."
  },
  {
    id: 'mlk_day',
    name: 'Martin Luther King Jr. Day',
    emoji: '🕊️',
    month: 0,
    calculateDate: (year) => getNthDayOfWeek(year, 0, 1, 3), // 3rd Monday in January
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a peaceful and inspiring Martin Luther King Jr. Day weekend.'
  },
  {
    id: 'valentines_day',
    name: "Valentine's Day",
    emoji: '❤️',
    month: 1,
    day: 14,
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a wonderful Valentine\'s Day filled with happiness!'
  },
  {
    id: 'presidents_day',
    name: "Presidents' Day",
    emoji: '🏛️',
    month: 1,
    calculateDate: (year) => getNthDayOfWeek(year, 1, 1, 3), // 3rd Monday in February
    defaultGoal: 'check_in',
    defaultNote: "Happy Presidents' Day weekend! Hope you get some downtime to relax and enjoy the long weekend."
  },
  {
    id: 'st_patricks',
    name: "St. Patrick's Day",
    emoji: '☘️',
    month: 2,
    day: 17,
    defaultGoal: 'gratitude',
    defaultNote: "Wishing you a fun, safe, and happy St. Patrick's Day!"
  },
  {
    id: 'memorial_day',
    name: 'Memorial Day',
    emoji: '🇺🇸',
    month: 4,
    calculateDate: (year) => getLastDayOfWeek(year, 4, 1), // Last Monday in May
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a peaceful and meaningful Memorial Day weekend with family and friends.'
  },
  {
    id: 'juneteenth',
    name: 'Juneteenth',
    emoji: '⭐',
    month: 5,
    day: 19,
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a joyful and reflective Juneteenth holiday.'
  },
  {
    id: 'independence_day',
    name: '4th of July / Independence Day',
    emoji: '🎆',
    month: 6,
    day: 4,
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a fantastic 4th of July! Enjoy the celebrations, food, and fireworks.'
  },
  {
    id: 'labor_day',
    name: 'Labor Day',
    emoji: '🛠️',
    month: 8,
    calculateDate: (year) => getNthDayOfWeek(year, 8, 1, 1), // 1st Monday in September
    defaultGoal: 'check_in',
    defaultNote: 'Hope you have a relaxing and fun Labor Day weekend!'
  },
  {
    id: 'halloween',
    name: 'Halloween',
    emoji: '🎃',
    month: 9,
    day: 31,
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a fun, safe, and festive Halloween!'
  },
  {
    id: 'veterans_day',
    name: 'Veterans Day',
    emoji: '🎖️',
    month: 10,
    day: 11,
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a peaceful and meaningful Veterans Day.'
  },
  {
    id: 'thanksgiving',
    name: 'Thanksgiving',
    emoji: '🦃',
    month: 10,
    calculateDate: (year) => getNthDayOfWeek(year, 10, 4, 4), // 4th Thursday in November
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you and your family a warm and Happy Thanksgiving! Hope you enjoy great food and good company.'
  },
  {
    id: 'christmas',
    name: 'Christmas & Winter Holidays',
    emoji: '🎄',
    month: 11,
    day: 25,
    defaultGoal: 'gratitude',
    defaultNote: 'Warmest holiday wishes to you and your loved ones! Hope you have a wonderful Christmas and a peaceful holiday season.'
  },
  {
    id: 'new_years_eve',
    name: "New Year's Eve",
    emoji: '✨',
    month: 11,
    day: 31,
    defaultGoal: 'check_in',
    defaultNote: "Wishing you a safe, happy, and festive New Year's Eve!"
  }
];

export interface UpcomingHoliday {
  id: string;
  name: string;
  emoji: string;
  date: Date;
  dateFormatted: string;
  daysRemaining: number;
  defaultGoal: 'gratitude' | 'promotion' | 'check_in';
  defaultNote: string;
}

/**
 * Returns upcoming holidays within the next ~120 days, sorted by nearest first.
 */
export function getUpcomingHolidays(referenceDate: Date = new Date()): UpcomingHoliday[] {
  const currentYear = referenceDate.getFullYear();
  const results: UpcomingHoliday[] = [];

  // Check current year and next year
  [currentYear, currentYear + 1].forEach((year) => {
    ANNUAL_HOLIDAYS.forEach((holiday) => {
      let holidayDate: Date;
      if (holiday.calculateDate) {
        holidayDate = holiday.calculateDate(year);
      } else {
        holidayDate = new Date(year, holiday.month, holiday.day || 1);
      }

      // Set to midnight for date diff
      const refMidnight = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
      const holMidnight = new Date(holidayDate.getFullYear(), holidayDate.getMonth(), holidayDate.getDate());
      const diffMs = holMidnight.getTime() - refMidnight.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

      // Include if holiday is today or upcoming within the next 120 days, or was within the last 1 day (for active day-of outreach)
      if (diffDays >= -1 && diffDays <= 120) {
        results.push({
          id: `${holiday.id}_${year}`,
          name: `${holiday.name} (${year})`,
          emoji: holiday.emoji,
          date: holidayDate,
          dateFormatted: holidayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          daysRemaining: diffDays,
          defaultGoal: holiday.defaultGoal,
          defaultNote: holiday.defaultNote
        });
      }
    });
  });

  return results.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

/**
 * Returns the single closest suggested upcoming holiday.
 */
export function getSuggestedHoliday(referenceDate: Date = new Date()): UpcomingHoliday {
  const upcoming = getUpcomingHolidays(referenceDate);
  if (upcoming.length > 0) {
    return upcoming[0];
  }
  return {
    id: 'general_holiday',
    name: 'Holiday Season',
    emoji: '🎁',
    date: referenceDate,
    dateFormatted: referenceDate.toLocaleDateString(),
    daysRemaining: 0,
    defaultGoal: 'gratitude',
    defaultNote: 'Wishing you a joyful holiday season and a prosperous year ahead!'
  };
}
