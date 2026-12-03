/*
  One motion vocabulary for the whole site, taken from the press itself.
  Drums and paper feeds turn at constant speed, sheets have mass when lifted,
  things that land drop fast and stop dead, and only type eases out.
*/
export const FEED = 'none'; // drums, rollers, paper feeding: constant speed
export const LIFT = 'power2.out'; // picking something up, 0.35 to 0.5 s
export const DROP = 'power4.in'; // landing, about 0.3 s, then a hard stop
export const REVEAL = 'expo.out'; // type only, about 0.9 s
