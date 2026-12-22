/**
 * Office location: Sheelavantar Oni, Durgad Bail, Hubballi 580020
 * (1st Floor, Shri Sai Sindgi, Sona Bazar Complex). Coordinates were
 * looked up from the business address; replace with the exact pin if the
 * owner shares one.
 */
export const OFFICE_LOCATION = { lat: 15.3409655, lng: 75.1436925 } as const;

const coords = `${OFFICE_LOCATION.lat},${OFFICE_LOCATION.lng}`;

/**
 * Google's supported embed format (/maps/embed?pb=...), the same kind of link that
 * "Share > Embed a map" produces. It sizes itself to the iframe, unlike the old
 * "maps?q=...&output=embed" link, which could draw the map in one corner of the iframe.
 * Same coordinates, same zoom (~z17), with a marker at the office.
 * To use a pin of the exact business listing instead, paste the src from Google Maps
 * (Share > Embed a map) here.
 */
const embedPb = [
  "!1m18!1m12!1m3!1d1000",
  `!2d${OFFICE_LOCATION.lng}`,
  `!3d${OFFICE_LOCATION.lat}`,
  "!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1",
  `!3m3!1m2!1s0x0%3A0x0!2s${encodeURIComponent("Shrinidhi Packers and Movers")}`,
  "!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin",
].join("");

export const MAP_EMBED_URL = `https://www.google.com/maps/embed?pb=${embedPb}`;
export const MAP_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${coords}`;
