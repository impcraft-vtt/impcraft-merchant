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
export const THEMES = {
  smith: {
    banner: `modules/${MODULE_ID}/assets/banners/smith.svg`,
    accent: "#d8b95a", accent2: "#2b2f38", bar1: "#7a1820", bar2: "#3a0e14",
    buy: { weapon: 50, armor: 50, tool: 40, gear: 20 },
    services: ["repair", "fitArmor", "silver"]
  },
  arcane: {
    banner: `modules/${MODULE_ID}/assets/banners/arcane.svg`,
    accent: "#9a86ff", accent2: "#271d5c", bar1: "#3b2b7a", bar2: "#1f1846",
    buy: { scroll: 60, treasure: 80, gear: 30 },
    services: []
  },
  alchemy: {
    banner: `modules/${MODULE_ID}/assets/banners/alchemy.svg`,
    accent: "#5fcf8a", accent2: "#123d2a", bar1: "#1f5a3b", bar2: "#11331f",
    buy: { potion: 50, consumable: 40, loot: 40, tool: 30 },
    services: ["identifyPoison", "brewOrder"]
  },
  general: {
    banner: `modules/${MODULE_ID}/assets/banners/general.svg`,
    accent: "#c3c9d4", accent2: "#2b2f38", bar1: "#3a3f4a", bar2: "#23262d",
    buy: { gear: 50, tool: 50, consumable: 40, loot: 30, weapon: 30, armor: 30 },
    services: []
  }
};

/**
 * Dienst-Vorlagen. Preise sind Startwerte, die der SL pro Händler ändern kann.
 * kind: instant (sofort) | order (Auftrag mit Wartezeit)
 * target: null | "weapon" | "armor" | "unidentified" – Ziel aus dem Inventar des Käufers
 * effect: null | "silver" | "identify" | "giveItem"
 */
export const SERVICE_PRESETS = {
  repair: { kind: "instant", price: 5, days: 0, target: null, effect: null, icon: "fa-solid fa-hammer" },
  fitArmor: { kind: "order", price: 10, days: 1, target: "armor", effect: null, icon: "fa-solid fa-shirt" },
  silver: { kind: "order", price: 100, days: 1, target: "weapon", effect: "silver", icon: "fa-solid fa-gem" },
  identifyPoison: { kind: "instant", price: 10, days: 0, target: null, effect: null, icon: "fa-solid fa-flask-vial" },
  brewOrder: { kind: "order", price: 0, days: 1, target: null, effect: "giveItem", icon: "fa-solid fa-flask", discount: 0.8 }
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
