export const MODULE_ID = "impcraft-merchant";
/** Frühere Modul-ID interner Testversionen – für die automatische Übernahme alter Daten. */
export const LEGACY_ID = "dq-merchant";
export const SOCKET = `module.${MODULE_ID}`;
export const FLAG = "merchant";

/** Kategorien in Anzeige-Reihenfolge. Zuordnung siehe data.mjs → itemCategory(). */
export const CATEGORIES = ["weapon", "armor", "potion", "scroll", "consumable", "tool", "gear", "treasure", "loot"];

/** Stimmungen des Händlers. */
export const MOODS = ["friendly", "irritated", "angry"];

/** Fertigkeiten fürs Feilschen (dnd5e-Schlüssel). */
export const HAGGLE_SKILLS = ["per", "dec", "itm"];

/**
 * Händler-Themes. Farben steuern Balken, Akzente und Rahmen; das Banner ist der Fallback,
 * wenn am Händler kein eigenes Ladenbild hinterlegt ist.
 */
const B = key => `modules/${MODULE_ID}/assets/banners/${key}.webp`;

export const THEMES = {
  smith: {
    banner: B("smith"),
    accent: "#d8b95a", accent2: "#2b2f38", bar1: "#7a1820", bar2: "#3a0e14",
    buy: { weapon: 50, armor: 50, tool: 40, gear: 20 },
    services: ["repair", "fitArmor", "silver"]
  },
  arcane: {
    banner: B("arcane"),
    accent: "#9a86ff", accent2: "#271d5c", bar1: "#3b2b7a", bar2: "#1f1846",
    buy: { scroll: 60, treasure: 80, gear: 30 },
    services: []
  },
  alchemy: {
    banner: B("alchemy"),
    accent: "#5fcf8a", accent2: "#123d2a", bar1: "#1f5a3b", bar2: "#11331f",
    buy: { potion: 50, consumable: 40, loot: 40, tool: 30 },
    services: ["identifyPoison", "brewOrder"]
  },
  general: {
    banner: B("general"),
    accent: "#c3c9d4", accent2: "#2b2f38", bar1: "#3a3f4a", bar2: "#23262d",
    buy: { gear: 50, tool: 50, consumable: 40, loot: 30, weapon: 30, armor: 30 },
    services: []
  },
  tavern: {
    banner: B("tavern"),
    accent: "#e8c46a", accent2: "#16343a", bar1: "#1d4a52", bar2: "#10282d",
    buy: { consumable: 40, gear: 20 },
    services: ["room", "meal", "rumors"]
  },
  temple: {
    banner: B("temple"),
    accent: "#e6d38a", accent2: "#2a3a52", bar1: "#3d5a80", bar2: "#22344d",
    buy: { treasure: 60, scroll: 40, potion: 40 },
    services: ["donation"]
  },
  jeweler: {
    banner: B("jeweler"),
    accent: "#9fb8e8", accent2: "#1a2346", bar1: "#26356b", bar2: "#141c3a",
    buy: { treasure: 90 },
    services: ["appraise"]
  },
  bowyer: {
    banner: B("bowyer"),
    accent: "#8fc49a", accent2: "#1f3328", bar1: "#2f4f3c", bar2: "#1a2e22",
    buy: { weapon: 50, consumable: 40, loot: 40 },
    services: ["restring", "arrowOrder"]
  },
  scribe: {
    banner: B("scribe"),
    accent: "#b9c7e0", accent2: "#1c2433", bar1: "#2c3a55", bar2: "#181f2e",
    buy: { scroll: 60, gear: 20, treasure: 30 },
    services: ["letter", "copyMap"]
  },
  stable: {
    banner: B("stable"),
    accent: "#a9c4a0", accent2: "#283039", bar1: "#3d4a56", bar2: "#232a32",
    buy: { gear: 40, tool: 30 },
    services: ["stabling", "shoeing"]
  },
  fence: {
    banner: B("fence"),
    accent: "#7fd18a", accent2: "#1b1f1d", bar1: "#2a302c", bar2: "#141715",
    buy: { weapon: 30, armor: 30, potion: 30, scroll: 30, consumable: 30, tool: 30, gear: 30, treasure: 40, loot: 40 },
    services: []
  },
  harbor: {
    banner: B("harbor"),
    accent: "#7cc6c9", accent2: "#16303a", bar1: "#1f4a5a", bar2: "#122b35",
    buy: { consumable: 40, gear: 40, loot: 40, treasure: 50 },
    services: ["passage"]
  }
};

/**
 * Dienst-Vorlagen. Preise sind Startwerte, die der SL pro Händler ändern kann.
 * kind: instant (sofort) | order (Auftrag mit Wartezeit)
 * target: null | "weapon" | "armor" | "unidentified" – Ziel aus dem Inventar des Käufers
 * effect: null | "silver" | "identify" (bestimmt das Ziel) | "giveItem"
 */
export const SERVICE_PRESETS = {
  repair: { kind: "instant", price: 5, days: 0, target: null, effect: null, icon: "fa-solid fa-hammer" },
  fitArmor: { kind: "order", price: 10, days: 1, target: "armor", effect: null, icon: "fa-solid fa-shirt" },
  silver: { kind: "order", price: 100, days: 1, target: "weapon", effect: "silver", icon: "fa-solid fa-gem" },
  identifyPoison: { kind: "instant", price: 10, days: 0, target: null, effect: null, icon: "fa-solid fa-flask-vial" },
  brewOrder: { kind: "order", price: 0, days: 1, target: null, effect: "giveItem", icon: "fa-solid fa-flask", discount: 0.8 },
  room: { kind: "instant", price: 0.5, days: 0, target: null, effect: null, icon: "fa-solid fa-bed" },
  meal: { kind: "instant", price: 0.3, days: 0, target: null, effect: null, icon: "fa-solid fa-utensils" },
  rumors: { kind: "instant", price: 0.1, days: 0, target: null, effect: null, icon: "fa-solid fa-comments" },
  donation: { kind: "instant", price: 1, days: 0, target: null, effect: null, icon: "fa-solid fa-hands-praying" },
  appraise: { kind: "instant", price: 5, days: 0, target: "unidentified", effect: "identify", icon: "fa-solid fa-magnifying-glass" },
  restring: { kind: "instant", price: 1, days: 0, target: null, effect: null, icon: "fa-solid fa-bullseye" },
  arrowOrder: { kind: "order", price: 0, days: 1, target: null, effect: "giveItem", icon: "fa-solid fa-feather", discount: 0.8 },
  letter: { kind: "instant", price: 0.2, days: 0, target: null, effect: null, icon: "fa-solid fa-feather-pointed" },
  copyMap: { kind: "order", price: 5, days: 2, target: null, effect: null, icon: "fa-solid fa-map" },
  stabling: { kind: "instant", price: 0.5, days: 0, target: null, effect: null, icon: "fa-solid fa-horse" },
  shoeing: { kind: "instant", price: 1, days: 0, target: null, effect: null, icon: "fa-solid fa-screwdriver-wrench" },
  passage: { kind: "instant", price: 2, days: 0, target: null, effect: null, icon: "fa-solid fa-sailboat" }
};

/** Standard-Händlerdaten (Flag am Akteur). */
export function defaultMerchant() {
  return {
    enabled: true,
    theme: "general",
    banner: "",
    hours: { open: 8, close: 18 },
    openMode: "open",   // open / closed – vom SL festgelegt
    autoHours: true,    // zusätzlich nach Öffnungszeiten (nur wenn die Moduleinstellung an ist)
    closedSign: "",     // Text auf dem Schild am Eingang
    range: 2,
    ignoreRange: false,
    priceFactor: 1,
    cash: 100,
    unlimitedCash: false,
    buy: { ...THEMES.general.buy },
    buyMagic: true,
    tables: [],
    restock: { mode: "fill", auto: "daily" },
    stock: [],
    services: [],
    spells: [],          // alt (v0.5): Zauber nur im Modul – ersetzt durch spellOffer
    spellOffer: {},      // Item-ID eines Zaubers auf dem NSC-Bogen → angeboten ja/nein
    spellRestore: true,  // neuer Tag: Zauberplätze/Anwendungen des NSCs auffüllen
    craft: { enabled: false, packs: [], types: ["weapon", "armor"], helpers: 0 },
    mood: "friendly",
    haggle: [],
    orders: [],
    log: [],
    undo: [],
    lastRestockDay: null,
    lastDay: null
  };
}
