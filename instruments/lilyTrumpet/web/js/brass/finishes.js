// Metal finishes: colors and roughness.
export const FINISHES = {
  lacquer: { label: 'Lacquer', body: 0xe3ab48, rough: 0.13, bell: 0xe3ab48, slide: 0xd9d2c2, trim: 0xe9b655, inside: 0xd99f3e },
  silver: { label: 'Silver', body: 0xe6e4df, rough: 0.09, bell: 0xe6e4df, slide: 0xe0ddd6, trim: 0xeeece6, inside: 0xdcd9d2 },
  red: { label: 'Red brass bell', body: 0xe3ab48, rough: 0.13, bell: 0xd98554, slide: 0xd9d2c2, trim: 0xe9b655, inside: 0xcd7746 },
  raw: { label: 'Raw brass', body: 0xb98a45, rough: 0.34, bell: 0xb28343, slide: 0xc2b89c, trim: 0xb68c4a, inside: 0xa67739 },
};
export const FINISH_LIST = Object.entries(FINISHES).map(([k, f]) => [k, f.label]);
