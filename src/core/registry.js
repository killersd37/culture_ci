/* =====================================================================
   Registre : associe des identifiants à des définitions (actions,
   écrans, panneaux, mini-jeux). Ajouter un élément revient à l'inscrire
   ici, sans modifier le code qui l'utilise.
   ===================================================================== */
export class Registry {
  constructor(kind) { this.kind = kind; this.items = new Map(); }
  register(id, def) {
    if (this.items.has(id)) throw new Error(`${this.kind} déjà inscrit : ${id}`);
    this.items.set(id, def); return def;
  }
  /** Inscrit chaque entrée d'un objet { id: définition } */
  registerAll(defs) { for (const [id, def] of Object.entries(defs)) this.register(id, def); return this; }
  get(id) { return this.items.get(id); }
  has(id) { return this.items.has(id); }
  ids() { return [...this.items.keys()]; }
  entries() { return [...this.items.entries()]; }
}
