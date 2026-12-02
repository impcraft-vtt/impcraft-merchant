export const MODULE_ID = "impcraft-merchant";
/** Frühere Modul-ID interner Testversionen – für die automatische Übernahme alter Daten. */
export const LEGACY_ID = "dq-merchant";
export const SOCKET = `module.${MODULE_ID}`;
export const FLAG = "merchant";

/** Kategorien in Anzeige-Reihenfolge. Zuordnung siehe data.mjs → itemCategory(). */
export const CATEGORIES = ["weapon", "armor", "potion", "scroll", "consumable", "tool", "gear", "treasure", "loot"];

/** Stimmungen des Händlers. */
export const MOODS = ["friendly", "irritated", "angry"];

/** „Impcraft · Waren“: Modul-ID, Händlertypen (Pack impcraft-goods.<typ>-de|en) und Qualitätsstufen. */
export const GOODS_ID = "impcraft-goods";
export const GOODS_TYPES = ["tavern", "tailor", "herbalist", "bowyer", "alchemist", "armory", "bookseller", "magic", "smithy", "general"];
export const QUALITIES = ["poor", "modest", "comfortable", "wealthy", "aristocratic"];
/** Händlertypen mit Auftragsarbeiten (flags.commission): beim Theme-Standard wird die Anfertigung eingeschaltet. */
export const GOODS_COMMISSION_TYPES = ["smithy"];

/** Fertigkeiten fürs Feilschen (dnd5e-Schlüssel). */
export const HAGGLE_SKILLS = ["per", "dec", "itm"];

/**
 * Händler-Themes. Farben steuern Balken, Akzente und Rahmen; das Banner ist der Fallback,
 * wenn am Händler kein eigenes Ladenbild hinterlegt ist.
 * stock: Warengruppen fürs Auswürfeln (stock.mjs) und feste Waren als dnd5e-Werkzeug-Schlüssel (CONFIG.DND5E.toolIds).
 * goods: Händlertyp aus „Impcraft · Waren“ (impcraft-goods), dessen Kompendium dazukommt (optional).
 */
const B = key => `modules/${MODULE_ID}/assets/banners/${key}.webp`;

export const THEMES = {
  smith: {
    banner: B("smith"),
    accent: "#E2BE76", ground: "#0D1729",
    buy: { weapon: 50, armor: 50, tool: 40, gear: 20 },
    services: ["repair", "fitArmor", "silver"],
    stock: { groups: ["simpleWeapon", "martialWeapon", "armor", "shield"], base: ["smith"], goods: "smithy" }
  },
  arcane: {
    banner: B("arcane"),
    accent: "#E2BE76", ground: "#171330",
    buy: { scroll: 60, treasure: 80, gear: 30 },
    services: [],
    stock: { groups: ["scroll", "wand", "wondrous"], base: ["calligrapher"], goods: "magic" }
  },
  alchemy: {
    banner: B("alchemy"),
    accent: "#E2BE76", ground: "#0E1F19",
    buy: { potion: 50, consumable: 40, loot: 40, tool: 30 },
    services: ["identifyPoison", "brewOrder"],
    stock: { groups: ["potion", "poison"], base: ["alchemist", "herb", "pois"], goods: "alchemist" }
  },
  general: {
    banner: B("general"),
    accent: "#E2BE76", ground: "#161B24",
    buy: { gear: 50, tool: 50, consumable: 40, loot: 30, weapon: 30, armor: 30 },
    services: [],
    stock: { groups: ["gear", "container", "food", "clothing", "ammo"], base: [], goods: "general" }
  },
  tavern: {
    banner: B("tavern"),
    accent: "#E2BE76", ground: "#0F1E24",
    buy: { consumable: 40, gear: 20 },
    services: ["room", "meal", "rumors"],
    stock: { groups: ["food", "gaming"], base: [], goods: "tavern" }
  },
  temple: {
    banner: B("temple"),
    accent: "#E2BE76", ground: "#1A2130",
    buy: { treasure: 60, scroll: 40, potion: 40 },
    services: ["donation"],
    stock: { groups: ["potion", "scroll"], base: [] }
  },
  jeweler: {
    banner: B("jeweler"),
    accent: "#E2BE76", ground: "#0F1534",
    buy: { treasure: 90 },
    services: ["appraise"],
    stock: { groups: ["gem", "art"], base: ["jeweler"] }
  },
  bowyer: {
    banner: B("bowyer"),
    accent: "#E2BE76", ground: "#11201A",
    buy: { weapon: 50, consumable: 40, loot: 40 },
    services: ["restring", "arrowOrder"],
    stock: { groups: ["rangedWeapon", "ammo"], base: ["woodcarver"], goods: "bowyer" }
  },
  scribe: {
    banner: B("scribe"),
    accent: "#E2BE76", ground: "#121829",
    buy: { scroll: 60, gear: 20, treasure: 30 },
    services: ["letter", "copyMap"],
    stock: { groups: ["scroll"], base: ["calligrapher", "cartographer", "forg"], goods: "bookseller" }
  },
  stable: {
    banner: B("stable"),
    accent: "#E2BE76", ground: "#161D23",
    buy: { gear: 40, tool: 30 },
    services: ["stabling", "shoeing"],
    stock: { groups: ["food", "container"], base: ["leatherworker"] }
  },
  fence: {
    banner: B("fence"),
    accent: "#E2BE76", ground: "#121615",
    buy: { weapon: 30, armor: 30, potion: 30, scroll: 30, consumable: 30, tool: 30, gear: 30, treasure: 40, loot: 40 },
    services: [],
    stock: { groups: ["potion", "poison", "scroll", "gear", "simpleWeapon", "martialWeapon", "rangedWeapon", "armor", "gem", "art", "kit", "wondrous"], base: ["thief", "disg", "forg"] }
  },
  tailor: {
    banner: B("tailor"),
    accent: "#E2BE76", ground: "#22132B",
    buy: { gear: 40, loot: 30, treasure: 40 },
    services: ["repair", "fitArmor"],
    stock: { groups: ["clothing"], base: [], goods: "tailor" }
  },
  herbalist: {
    banner: B("herbalist"),
    accent: "#E2BE76", ground: "#13261B",
    buy: { consumable: 40, potion: 40, loot: 30 },
    services: ["identifyPoison"],
    stock: { groups: [], base: ["herb"], goods: "herbalist" }
  },
  armory: {
    banner: B("armory"),
    accent: "#E2BE76", ground: "#121A24",
    buy: { weapon: 50, armor: 50 },
    services: ["repair", "fitArmor", "silver"],
    stock: { groups: ["simpleWeapon", "martialWeapon", "rangedWeapon", "armor", "shield"], base: [], goods: "armory" }
  },
  harbor: {
    banner: B("harbor"),
    accent: "#E2BE76", ground: "#0C1E24",
    buy: { consumable: 40, gear: 40, loot: 40, treasure: 50 },
    services: ["passage"],
    stock: { groups: ["food", "gear", "container", "tradeGood"], base: ["navg"] }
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
    shopName: "",       // Ladenname; leer = nur der Akteursname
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
    settlement: "",      // Ortsgröße fürs Auswürfeln: "" | village | town | city
    quality: { min: "", max: "" },   // Qualität der Impcraft-Waren, leer = nach Ortsgröße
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
