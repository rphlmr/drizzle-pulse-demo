import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
/** Combine class names and resolve conflicts between Tailwind utilities. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
