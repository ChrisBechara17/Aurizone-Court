import { useEffect, useRef } from 'react';
import { venueDateKey, venueToday } from '@/utils/dateUtils';

/**
 * Keep a selected day current when the app stays open past midnight in Beirut.
 * Moves on if the selection was "today"; with `neverPast`, any past day moves too.
 */
export function useDayRollover(day: Date, setDay: (day: Date) => void, neverPast = false) {
  const lastToday = useRef(venueDateKey(venueToday()));
  useEffect(() => {
    const check = () => {
      const today = venueDateKey(venueToday());
      if (today === lastToday.current) return;
      const selected = venueDateKey(day);
      if (selected === lastToday.current || (neverPast && selected < today)) setDay(venueToday());
      lastToday.current = today;
    };
    check();
    const timer = setInterval(check, 15_000);
    return () => clearInterval(timer);
  }, [day, setDay, neverPast]);
}
