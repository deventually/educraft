import { courseWeekOn, todayIn } from "~/lib/calendar/weeks";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { getBreakWeeks, getTimeZone } from "./repositories/settings.server";

/** The course week today falls in (P27.4), or null: no start date, a break, before or after. */
export async function currentCourseWeek(startDate: string | undefined): Promise<number | null> {
  if (!startDate) return null;
  const [breakWeeks, timeZone] = await Promise.all([getBreakWeeks(), getTimeZone()]);
  const on = courseWeekOn(startDate, breakWeeks, todayIn(timeZone, new Date()), COURSE_LIMITS.week);
  return on.kind === "week" ? on.week : null;
}
