// Chemin d'un fichier public. Dans le prototype « fichier unique », les photos
// sont intégrées (window.__TTT_ASSETS) : aucune requête externe, ce qui évite
// les blocages des pages intégrées (notamment Safari sur iPhone).
export const asset = (p) => (typeof window !== 'undefined' && window.__TTT_ASSETS?.[p]) || `${import.meta.env.BASE_URL}${p}`
