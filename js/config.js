/** Everything that can be tuned, in one place. */

/** Sweatiness is logged from 1 to 5, and 3 is the goal. */
export const SWEAT_MIN = 1;
export const SWEAT_MAX = 5;
export const SWEAT_TARGET = 3;
export const SWEAT_LABELS = {
  1: 'Very dry',
  2: 'Dry',
  3: 'Perfect',
  4: 'Sweaty',
  5: 'Very sweaty',
};

/** The units a device can use, with the range of its values. */
export const UNITS = {
  mA: {label: 'Current', short: 'mA', min: 1, max: 40},
  V: {label: 'Voltage', short: 'V', min: 1, max: 60, start: 15},
  Level: {label: 'Level', short: 'lvl', min: 1, max: 10, start: 4},
};
export const MINUTES = {min: 1, max: 60};
export const MAX_DEVICES = 4;

/** The areas, with the values a first treatment starts with. */
export const AREAS = [
  {id: 'hands', name: 'Hands', value: 13, minutes: 10},
  {id: 'feet', name: 'Feet', value: 15, minutes: 15},
  {id: 'underarms', name: 'Underarms', value: 10, minutes: 15},
];

/** What can be tracked, in the order of Settings. Flags are set per day. */
export const TRACKING = {
  weather: 'Weather',
  stress: 'Stress',
  sport: 'Sport',
  other: 'Other treatment',
  additive: 'Additive',
};
export const FLAGS = ['stress', 'sport', 'other'];

/** The chart shows 3 days back, today and 2 days of the forecast. */
export const DAYS_BACK = 3;
export const DAYS_AHEAD = 2;
export const FORECAST_DAYS = 7;

/** A day starts at this hour, so a late evening still belongs to it. */
export const DAY_START_HOUR = 4;
/** Coming back after this long always opens today. */
export const BACK_TO_TODAY_MS = 10 * 60 * 1000;
/** Where Send data in Settings goes. */
export const DATA_EMAIL = 'wire_hafts_2s@icloud.com';
