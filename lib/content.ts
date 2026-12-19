/**
 * Roadster page copy and section configuration.
 *
 * Copy is sourced from the live Tesla Roadster page (tesla.com/roadster).
 * Obsolete generational figures (1.9s / 250+ mph / 620 miles) are intentionally
 * excluded — they are not present on the current reference page.
 */

/** Capability chips shown in the hero (live page: hero capability row). */
export const HERO_CAPABILITIES = [
  "Active Aero",
  "Cold-Gas Thrusters",
  "Multi-Mode Suction System",
] as const;

/** Footer disclosure shown on the landing page. */
export const UNOFFICIAL_NOTE =
  "Independent portfolio recreation. Not affiliated with Tesla, Inc. No reservation or payment is accepted.";

/** Five-part editorial showcase copy (from Tesla's Roadster page). */
export type EditorialItem = {
  key: string;
  title: string;
  body: string;
  image: string;
  alt: string;
};

export const EDITORIAL_ITEMS: EditorialItem[] = [
  {
    key: "hiddenAero",
    title: "Hidden Aero",
    body:
      "Designed to be minimalist yet highly technical. Hidden headlights, a full-length taillight and flush-mounted aerodynamics conceal the vehicle's true form. It is grounded by super light wheels with thin spokes that reinforce its structural strength when earthbound.",
    image: "/images/roadster/roadster-aero.jpg",
    alt: "Tesla Roadster hidden aero — flush aerodynamic surfaces",
  },
  {
    key: "anoWhite",
    title: "Ano White",
    body:
      "Ano White paint takes inspiration from aerospace techniques that provide UV and cryogenic protection when exposed to the harshness of space, plus electrostatic dissipation and corrosion resistance to protect rockets during pre-launch and recovery.",
    image: "/images/roadster/roadster-exterior-side.jpg",
    alt: "Tesla Roadster Ano White paint finish",
  },
  {
    key: "goldGlazed",
    title: "Gold Glazed",
    body:
      "Tinted glass windows are designed to mimic the copper coating that gives spacesuit visors their gold radiance. Subtle titanium accents further embody space-age design while accentuating the vehicle's most unique features.",
    image: "/images/roadster/roadster-glass-roof.jpg",
    alt: "Tesla Roadster gold glazed tinted glass",
  },
  {
    key: "supersonic",
    title: "Supersonic",
    body:
      "Our iconic Ultrawhite interior is accented with gray microsuede detailing. Seats feature microsuede bolsters for added grip. Yoke is designed specifically for steer by wire. A center touchscreen supported by two smaller forward displays provides critical driving info.",
    image: "/images/roadster/roadster-interior.jpg",
    alt: "Tesla Roadster Supersonic interior",
  },
  {
    key: "massControl",
    title: "Mass Control",
    body:
      "First principles engineering, manual controls and a fixed seat position help reduce overall vehicle mass. With lightweight, high-strength materials throughout, including magnesium, titanium and carbon fiber, we are able to achieve even greater reductions. This allows Roadster to respond to driver inputs almost instantly during extra-dimensional driving.",
    image: "/images/roadster/roadster-performance.jpg",
    alt: "Tesla Roadster mass control engineering",
  },
];

/** Out of This World section content (from Tesla's Roadster page). */
export const OUT_OF_THIS_WORLD = {
  kicker: "Out of This World",
  headline:
    "We already put Roadster in a rocket. Now we put a rocket in Roadster.",
  body:
    "We created a vehicle capable of next-level performance. Additional SpaceX components can transform that road performance into a truly revolutionary experience.",
};

/** Beyond The Limits of Physics section content (from Tesla's Roadster page). */
export const BEYOND_LIMITS = {
  kicker: "Beyond The Limits of Physics",
  body:
    "Our multi-mode fan and ground sealing system acts as a downforce generator, pulling air out from beneath the vehicle. This provides enough suction to hold the vehicle upside down, even when stationary. Powered fans and active wings maximize traction and cornering speeds in all conditions, achieving massive downforce at zero speed. A next-gen steer-by-wire system offers incredible feedback in various road conditions. Activate Track Mode to lower the car and transform the suspension. High downforce or low drag modes can then be used as needed on the track. 1",
};

/** Gravity Defying section content (from Tesla's Roadster page). */
export const GRAVITY_DEFYING = {
  kicker: "Gravity Defying",
  body:
    "Advanced cold-gas thrusters use all-electric actuators to offer precise thrust, completing micro adjustments within a fraction of a second. This helps stabilize the vehicle in flight. 1",
};

export type ReservationSchedule = {
  total: number;
  initial: number;
  remaining: number;
  deadlineDays: number;
  refundability: string;
};

export const PAYMENT_ASSET = "USDT";
export const PAYMENT_NETWORK = "Solana";
export const PAYMENT_WALLET =
  "2VFQR7tdTt1vqf6jPdP5CVwrndJdiTvajiqrVLq6X18G";
export const USDT_MINT =
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
export const PAYMENT_NETWORK_WARNING =
  "Important: Send USDT using the Solana network only. Sending funds through another network or sending an unsupported token may result in your payment not being recognized.";

/** Vehicle options and reservation schedules used by the reservation experience. */
export type RoadsterConfig = {
  key: "performance" | "thrust" | "rocket";
  name: string;
  availability: string;
  description: string;
  features: readonly string[];
  image: string;
  alt: string;
  reservation?: ReservationSchedule;
};

export const ROADSTER_CONFIGS: RoadsterConfig[] = [
  {
    key: "performance",
    name: "Performance",
    availability: "BY RESERVATION",
    description:
      "Road ready with seating for two. Features active aerodynamics and a multi-mode suction system that maximizes downforce for high-performance driving.",
    features: [
      "Seating for two",
      "Active aerodynamics",
      "Multi-mode suction system",
    ],
    image: "/images/roadster/roadster-exterior-front.jpg",
    alt: "Tesla Roadster Performance configuration",
    reservation: {
      total: 50000,
      initial: 5000,
      remaining: 45000,
      deadlineDays: 10,
      refundability: "The reservation payment is fully refundable.",
    },
  },
  {
    key: "thrust",
    name: "Thrust",
    availability: "LIMITED RELEASE",
    description:
      "Race ready with seating for two. Includes Performance features and acceleration thrusters.",
    features: [
      "Seating for two",
      "Performance features",
      "Acceleration thrusters",
    ],
    image: "/images/roadster/roadster-exterior-side.jpg",
    alt: "Tesla Roadster Thrust configuration",
    reservation: {
      total: 250000,
      initial: 5000,
      remaining: 245000,
      deadlineDays: 10,
      refundability: "The reservation payment is fully refundable.",
    },
  },
  {
    key: "rocket",
    name: "Rocket",
    availability: "INVITE ONLY",
    description:
      "Air ready with seating for one. Includes Performance and Thrust features plus a full flight system.",
    features: [
      "Seating for one",
      "Performance features",
      "Thrust features",
      "Full flight system",
    ],
    image: "/images/roadster/roadster-hover.jpg",
    alt: "Tesla Roadster Rocket configuration",
  },
];

/** Footnote disclosure from Tesla's Roadster page. */
export const FOOTNOTE_1 =
  "1 Available with the Rocket trim only, which is not available in all regions.";

/** Disclosure note shown under configurations. */
export const CONFIG_DISCLOSURE =
  "Reservation and invitation requests are frontend previews only. No payment is accepted or verified.";

/** See For Yourself section content. */
export const SEE_FOR_YOURSELF = {
  kicker: "See For Yourself",
  headline: "Feat of strength: complete.",
};

/** Closing CTA section content. */
export const CLOSING_CTA = {
  kicker: "Roadster",
  headline: "Be among the first to drive it.",
  body:
    "Explore the reservation preview. This independent recreation does not connect to Tesla's checkout or accept payment.",
  primaryLabel: "Reserve Now",
  secondaryLabel: "Get Updates",
};
