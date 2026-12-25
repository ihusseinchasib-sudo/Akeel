export interface UserState {
  locale: 'ar' | 'en'; // اللغة الحالية
  streakCount: number; // عدد الأيام المتتابعة الحالية
  longestStreak: number;
  lastCompletedDate: string | null; // ISO — لآخر يوم أكمل فيه المستخدم كل أهدافه
  firstActiveDate: string | null; // ISO — أول يوم بدأ فيه المستخدم (لتمييز حالة "حطبات")
  freezeCount: number; // رصيد عناصر التجميد (مثلاً 0 / 3 / 6)
  totalFlamesEarned: number; // عدّاد تراكمي (للتوسعة المستقبلية)
  firstCompletionFreezeAwarded?: boolean; // علم داخلي لمنع تكرار منح التجميد عند أول إكمال
}
