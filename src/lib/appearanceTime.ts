/** The customer-facing site follows each visitor's local morning, afternoon and night. */
export type DayPart = 'morning' | 'afternoon' | 'night';
export type AppearancePreference = 'auto' | 'light' | 'dark';

export const APPEARANCE_STORAGE_KEY = 'qt_limousine_appearance_v1';

export function getDayPart(date: Date = new Date()): DayPart {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'night';
}

export function effectiveDayPart(preference: AppearancePreference, part: DayPart): DayPart {
  if (preference === 'light') return 'morning';
  if (preference === 'dark') return 'night';
  return part;
}

export function parseAppearancePreference(input: unknown): AppearancePreference {
  return input === 'light' || input === 'dark' ? input : 'auto';
}

export function nextAppearancePreference(current: AppearancePreference): AppearancePreference {
  // First tap from Auto offers immediate relief from glare.
  return current === 'auto' ? 'dark' : current === 'dark' ? 'light' : 'auto';
}

/** Optional publication dates are inclusive calendar days in Vietnam. */
export function bannerInSeason(slide:{visible?:boolean;startDate?:string;endDate?:string},day=new Date(Date.now()+7*3600000).toISOString().slice(0,10)){
 return slide.visible===true&&(!slide.startDate||slide.startDate<=day)&&(!slide.endDate||slide.endDate>=day);
}
