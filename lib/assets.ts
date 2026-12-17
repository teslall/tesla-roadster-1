/**
 * Tesla Roadster image asset configuration.
 *
 * SOURCE OF TRUTH FOR IMAGE URLS. Keep all asset URLs here so they can be
 * replaced or swapped in one place.
 *
 * IMPORTANT IMAGE SOURCING NOTES:
 * - Direct access to tesla.com was blocked (HTTP 403) during research, so the
 *   full digitalassets.tesla.com CDN URLs below could NOT be verified or
 *   downloaded. They are constructed from the observed asset filenames and the
 *   known Tesla CDN base path, but the exact path/hash segments are unknown.
 * - Real Roadster images were sourced from the CarBuzz gallery of the official
 *   Oct 15, 2026 Roadster reveal event (Tesla-credited photos) and downloaded
 *   locally into /public/images/roadster/.
 * - See public/images/roadster/manifest.json for the full image-source manifest
 *   with original source URLs, verification status, and usage/licensing notes.
 * - The logo placeholder remains a local SVG because no verified Roadster
 *   wordmark asset was obtainable.
 */

export const TESLA_CDN_BASE =
  "https://digitalassets.tesla.com/tesla-contents/image/upload";

export type RoadsterAsset = {
  /** Logical key used by components. */
  key: string;
  /** Observed filename on Tesla's page. */
  filename: string;
  /** Unverified Tesla CDN URL (full path/hash unknown). */
  cdnUrl: string | null;
  /** Local path under /public/images/roadster. */
  local: string;
  /** Whether the asset is a verified real Roadster image. */
  verified: boolean;
  /** Human note on sourcing status. */
  note: string;
};

export const ROADSTER_IMAGES: RoadsterAsset[] = [
  {
    key: "hero",
    filename: "2028-tesla-roadster-exterior-2.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-exterior-front.jpg",
    verified: true,
    note:
      "Hero image. Tesla-credited Roadster exterior photo from CarBuzz's reveal gallery. See manifest.json.",
  },
  {
    key: "pilot",
    filename: "Roadster-02-Pilot-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-exterior-front.jpg",
    verified: true,
    note:
      "'A True Pilot's Car' image. Tesla-credited overhead rear exterior view.",
  },
  {
    key: "carouselSlide1",
    filename: "Roadster-03-Carousel-Slide-1-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-aero.jpg",
    verified: true,
    note:
      "Carousel slide 1 (Hidden Aero). Verified real Roadster aero/wing photo.",
  },
  {
    key: "carouselSlide2",
    filename: "Roadster-03-Carousel-Slide-2-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-exterior-side.jpg",
    verified: true,
    note:
      "Carousel slide 2 (Ano White). Verified real Roadster side exterior photo.",
  },
  {
    key: "world",
    filename: "Roadster-04-World-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-hover.jpg",
    verified: true,
    note:
      "'Out of This World' image. Verified real Roadster hover/flight photo.",
  },
  {
    key: "gravity",
    filename: "Roadster-06-Gravity-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-thrusters.jpg",
    verified: true,
    note:
      "'Gravity Defying' image. Verified real Roadster thrusters photo.",
  },
  {
    key: "augments",
    filename: "Roadster-07-Augments-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-performance.jpg",
    verified: true,
    note:
      "Performance augments image. Verified real Roadster fan/suction photo.",
  },
  {
    key: "logo",
    filename: "Tesla Motors.svg",
    cdnUrl: null,
    local: "/images/tesla-wordmark.svg",
    verified: false,
    note:
      "Tesla wordmark vector from Wikimedia Commons, cropped from the published Tesla Motors SVG. Source and attribution are recorded in the image manifest.",
  },
  {
    key: "roadsterWordmark",
    filename: "ROADSTER wordmark",
    cdnUrl: null,
    local: "/images/roadster-wordmark.svg",
    verified: false,
    note:
      "Locally styled approximation of the wordmark visible on Tesla's Roadster page; it is not an official Tesla asset.",
  },
  {
    key: "exteriorRear",
    filename: "Roadster-08-Exterior-Rear-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-exterior-rear.jpg",
    verified: true,
    note:
      "Rear exterior photo. Verified real Roadster rear view with thrusters.",
  },
  {
    key: "wheels",
    filename: "Roadster-09-Wheels-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-wheels.jpg",
    verified: true,
    note:
      "Wheel detail photo. Verified real Roadster wheel photo.",
  },
  {
    key: "interior",
    filename: "Roadster-10-Interior-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-interior.jpg",
    verified: true,
    note:
      "Interior photo. Verified real Roadster Ultrawhite cabin photo.",
  },
  {
    key: "cockpit",
    filename: "Roadster-11-Cockpit-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-cockpit.jpg",
    verified: true,
    note:
      "Cockpit photo. Verified real Roadster yoke/cockpit photo.",
  },
  {
    key: "seats",
    filename: "Roadster-12-Seats-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-seats.jpg",
    verified: true,
    note:
      "Seats photo. Verified real Roadster seats photo.",
  },
  {
    key: "glassRoof",
    filename: "Roadster-13-Glass-Roof-Desktop.jpg",
    cdnUrl: null,
    local: "/images/roadster/roadster-glass-roof.jpg",
    verified: true,
    note:
      "Glass roof photo. Verified real Roadster glass roof photo.",
  },
];

export const getAsset = (key: string): RoadsterAsset =>
  ROADSTER_IMAGES.find((a) => a.key === key) ?? ROADSTER_IMAGES[0];

export const HERO_IMAGE = getAsset("hero");
