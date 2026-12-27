// GitHub Pages serves the scene; NodeLab hosts the shared game.
const sharedBase = 'https://api.statetty.com/api/ring-racer/api/';

export function gameApiUrl(path, hostname = globalThis.location?.hostname || '') {
  const base = hostname === 'asosab.github.io' ? sharedBase : './api/';
  return base + path;
}
