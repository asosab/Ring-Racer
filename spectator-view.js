// The street scene can follow ring races, whose players have scene coordinates.
// Relay and town races use a different coordinate system.
export function sortijaSpectator(race) {
  if(!race || (race.mode && race.mode!=='sortija') || !Array.isArray(race.players) ||
     !race.players.length || !race.players.every(p=>p && Number.isFinite(p.x) && Number.isFinite(p.z))) return null;
  return race;
}

export function sortijaFocus(race,fallback) {
  const valid=sortijaSpectator(race);
  return valid ? valid.players.reduce((sum,p)=>sum+p.x,0)/valid.players.length : fallback;
}
