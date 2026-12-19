/* =====================================================================
   Bus d'événements : les systèmes se préviennent sans se connaître.
   Les écouteurs sont appelés dans l'ordre d'abonnement, de façon synchrone.
   Événements du jeu :
     frame (dt)                 — à chaque image, une fois le monde chargé
     overlay:changed            — une fenêtre s'ouvre ou se ferme
     quests:changed             — l'état d'une mission a changé
     minigame:won ({id, level}) — un mini-jeu est réussi
     minigame:closed            — la fenêtre d'un mini-jeu est fermée
     xp ({n, reason}) · levelup (niveau) — progression du joueur
   ===================================================================== */
export class EventBus {
  constructor() { this.map = new Map(); }
  /** Abonne fn à type ; renvoie la fonction de désabonnement */
  on(type, fn) {
    const set = this.map.get(type) || this.map.set(type, new Set()).get(type);
    set.add(fn); return () => set.delete(fn);
  }
  off(type, fn) { this.map.get(type)?.delete(fn); }
  emit(type, payload) { const set = this.map.get(type); if (set) for (const fn of [...set]) fn(payload); }
}
