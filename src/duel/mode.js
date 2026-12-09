// Which battle a fight opens: the duel (the main mode, updated from now on) or the old battle,
// kept playable from settings (전투 방식).
/** The scene name for a fight with this save's settings: 'duel' or 'battle'. */
export function battleSceneFor(save) {
  return save && save.settings && save.settings.battleMode === 'classic' ? 'battle' : 'duel';
}
