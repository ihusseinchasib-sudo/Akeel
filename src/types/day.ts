export type DayStatus = 'idle' | 'active' | 'completed' | 'failed';

export interface Goal {
  id: string;
  text: string;
  completed: boolean;
}

export interface Day {
  date: string; // ISO yyyy-mm-dd
  dayOfWeek: number; // 0..6
  goals: Goal[];
  status: DayStatus; // idle: لا أهداف | active: بها أهداف غير مكتملة | completed: تحقق الشرط | failed: انتهى اليوم ولم يتحقق
  isFrozen: boolean; // هل تم استخدام عنصر تجميد لهذا اليوم
}
