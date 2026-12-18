import { format, subHours } from "date-fns";

// The business day starts at this hour (24h clock). 9 = 9 AM.
export const DAY_START_HOUR = 9;

// A Date shifted back so that times before 9 AM count as the previous day.
export function getBusinessDayDate(now = new Date()) {
  return subHours(now, DAY_START_HOUR);
}

// "yyyy-MM-dd" for the current business day. Use this wherever the app used today's date.
export function getBusinessDate(now = new Date()) {
  return format(getBusinessDayDate(now), "yyyy-MM-dd");
}
