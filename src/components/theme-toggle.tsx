import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

import { Button } from '@/components/ui/button';

/** Switch the dashboard theme and remember the choice for later visits. */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#171717' : '#fafafa');
  }, [dark]);

  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  function toggle() {
    const next = !dark;

    setDark(next);

    try {
      localStorage.setItem('drizzle-pulse-theme', next ? 'dark' : 'light');
    } catch {
      /* The theme still works when browser storage is unavailable. */
    }
  }

  return (
    <Button variant="outline" size="icon" onClick={toggle} aria-label={label} title={label}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </Button>
  );
}
