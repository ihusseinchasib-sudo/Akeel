import type { Day } from './day';

export interface Week {
  startDate: string; // ISO — بداية الأسبوع
  days: Day[]; // طولها 7 دائماً
}
