// GitHub Pages serves the scene; NodeLab hosts the shared game.
export const sharedGameUrl = 'https://api.statetty.com/api/ring-racer/';
const sharedBase = sharedGameUrl + 'api/';

export function gameApiUrl(path, hostname = globalThis.location?.hostname || '') {
  const base = hostname === 'asosab.github.io' ? sharedBase : './api/';
  return base + path;
}
