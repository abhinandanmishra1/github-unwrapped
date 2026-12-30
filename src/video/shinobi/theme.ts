// Night ink-wash palette and type for the shinobi video.

export const ink = {
  colors: {
    /** Black sumi ink: the nearest ridges, silhouettes and lettering on paper. */
    sumi: '#10131f',
    /** Prussian blue of the high night sky. */
    prussian: '#0c1f3f',
    /** Slate blue the far mountains and mist dissolve into. */
    mist: '#7f9fb0',
    /** The last warmth along the horizon. */
    dusk: '#d08d74',
    moon: '#fbf1d3',
    /** Mulberry paper. */
    washi: '#ead8b0',
    /** Seal red: the one loud accent. */
    vermilion: '#d93a22',
    lantern: '#ffb54d',
    /** Text on dark ink. */
    cream: '#fbf0d6',
    /** Secondary text on dark ink. */
    creamSoft: '#d3cbb8',
  },
  fonts: {
    display: "'Reggae One', 'Kaisei Tokumin', serif",
    body: "'Kaisei Tokumin', serif",
    /** Brush kanji only; its Latin is not loaded. */
    brush: "'Yuji Boku', serif",
  },
} as const;
