/** Icons as inline SVG, drawn on a 24 by 24 grid in the color of the text. */

const TRAY =
  '<path d="M6.5 10.5H5.8A1.8 1.8 0 0 0 4 12.3v7A1.8 1.8 0 0 0 5.8 21h12.4a1.8 1.8 0 0 0 1.8-1.7v-7a1.8 1.8 0 0 0-1.8-1.8h-.7"/>';
const ARROW_UP = '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/>';
const ARROW_DOWN = '<path d="M12 3v12"/><path d="M8 11l4 4 4-4"/>';

const SHAPES = {
  hands:
    '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V5a2 2 0 0 0-4 0v9"/><path d="M6 14v-1a2 2 0 0 0-4 0v2a8 8 0 0 0 16 0v-4a2 2 0 0 0-4 0"/>',
  feet: '<path d="M8 20c0 1.5 1.3 2.5 3 2.5s3-1 3-2.5c0-1.8-.5-3.2-.5-5 0-2.2 1.2-3.7 1.2-6 0-2.6-1.8-4.5-4.2-4.5S6.8 6.4 6.8 9c0 2.3 1.2 3.8 1.2 6 0 1.8 0 3.2 0 5z"/><circle cx="7.5" cy="3.2" r="0.8"/><circle cx="10.2" cy="2.6" r="0.9"/><circle cx="12.9" cy="3.1" r="0.8"/><circle cx="15.1" cy="4.4" r="0.7"/>',
  underarms:
    '<circle cx="8.5" cy="4.6" r="2.1"/><path d="M8.5 8.8v6.7"/><path d="M8.5 15.5l-2.6 5.5"/><path d="M8.5 15.5l2.6 5.5"/><path d="M8.5 10.3l-3.7 3.9"/><path d="M8.5 10.3l6.8-6.3"/><path d="M13.6 10.2c-.8 1-1.2 1.7-1.2 2.3a1.2 1.2 0 0 0 2.4 0c0-.6-.4-1.3-1.2-2.3z"/>',
  treatment: '<path d="M13 2.5 4.5 13.5h7l-1 8 8.5-11h-7z"/>',
  drop: '<path d="M12 2.7l5.7 6.8a7.4 7.4 0 1 1-11.4 0L12 2.7z"/>',
  sliders:
    '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  open: '<path d="M6 9.5l6 6 6-6"/>',
  weather:
    '<path d="M7 18a4 4 0 1 1 .9-7.9A5.5 5.5 0 0 1 18.5 12 3 3 0 0 1 18 18z"/>',
  stress: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  sport:
    '<circle cx="14" cy="4.5" r="1.8"/><path d="M6 21l3.5-5.5 3 2.5 1.5-6 3 3h3"/><path d="M8 11l4-2.5 2 3"/>',
  other:
    '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M10.2 9.4l3.6 5.2"/>',
  additive:
    '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
  temperature: '<path d="M14 14.76V5a2 2 0 0 0-4 0v9.76a4 4 0 1 0 4 0z"/>',
  humidity:
    '<path d="M3 8c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M3 13c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M3 18c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>',
  share: ARROW_UP + TRAY,
  export: ARROW_UP + TRAY,
  load: ARROW_DOWN + TRAY,
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/>',
  trash:
    '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.2a1.5 1.5 0 0 0 1.5 1.3h6.2a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v6M14 11v6"/>',
};

/** Icons are 18px, except these. */
const SIZES = {
  open: 13,
  temperature: 15,
  humidity: 15,
  pin: 17,
  share: 19,
  export: 16,
  load: 16,
  mail: 16,
  trash: 16,
};

const svg = (size, shape) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.75" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;

export const ICONS = {};
for (const [name, shape] of Object.entries(SHAPES)) {
  ICONS[name] = svg(SIZES[name] ?? 18, shape);
}

/** The mark inside the check boxes. */
export const CHECK =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3.2 8.5 6.5 11.8 12.8 4.6"/></svg>';
