export const CAR_FEATURE_GROUPS = [
  {
    title: "Body",
    items: [
      { id: "hatch", label: "Hatch" },
      { id: "sedan", label: "Sedan" },
      { id: "wagon", label: "Wagon" },
      { id: "suv", label: "SUV" },
      { id: "ute", label: "Ute" },
      { id: "van", label: "Van" },
      { id: "people-mover", label: "People mover" },
      { id: "coupe", label: "Coupe" },
      { id: "convertible", label: "Convertible" },
    ],
  },
  {
    title: "Drive",
    items: [
      { id: "fwd", label: "Front-wheel drive" },
      { id: "rwd", label: "Rear-wheel drive" },
      { id: "awd", label: "All-wheel drive" },
      { id: "phev", label: "Plug-in hybrid" },
      { id: "self-charging", label: "Self-charging hybrid" },
    ],
  },
  {
    title: "Charging and battery",
    items: [
      { id: "ac-charge", label: "AC charging" },
      { id: "dc-charge", label: "DC fast charging" },
      { id: "v2l", label: "Vehicle-to-load" },
      { id: "heat-pump", label: "Heat pump" },
      { id: "home-charger", label: "Home charger included" },
      { id: "charge-cable", label: "Portable charge cable included" },
    ],
  },
  {
    title: "Safety",
    items: [
      { id: "reverse-camera", label: "Reversing camera" },
      { id: "sensors-front", label: "Front parking sensors" },
      { id: "sensors-rear", label: "Rear parking sensors" },
      { id: "camera-360", label: "360-degree camera" },
      { id: "blind-spot", label: "Blind-spot warning" },
      { id: "lane-keep", label: "Lane keeping" },
      { id: "adaptive-cruise", label: "Adaptive cruise control" },
      { id: "aeb", label: "Auto emergency braking" },
      { id: "rear-cross", label: "Rear cross-traffic alert" },
      { id: "isofix", label: "Child seat anchors (ISOFIX)" },
    ],
  },
  {
    title: "Inside",
    items: [
      { id: "carplay", label: "Apple CarPlay" },
      { id: "android-auto", label: "Android Auto" },
      { id: "nav", label: "Built-in navigation" },
      { id: "hud", label: "Head-up display" },
      { id: "leather", label: "Leather seats" },
      { id: "heated-seats", label: "Heated seats" },
      { id: "vent-seats", label: "Ventilated seats" },
      { id: "heated-wheel", label: "Heated steering wheel" },
      { id: "sunroof", label: "Sunroof or glass roof" },
      { id: "keyless", label: "Keyless entry" },
      { id: "power-tailgate", label: "Power tailgate" },
      { id: "wireless-charge", label: "Wireless phone charging" },
    ],
  },
  {
    title: "Outside and history",
    items: [
      { id: "tow-bar", label: "Tow bar" },
      { id: "roof-rails", label: "Roof rails" },
      { id: "one-owner", label: "One owner" },
      { id: "service-history", label: "Full service history" },
      { id: "warranty", label: "Balance of new-car warranty" },
      { id: "battery-test", label: "Battery health test available" },
    ],
  },
] as const;

const LABELS = new Map(CAR_FEATURE_GROUPS.flatMap((group) => group.items.map((item) => [item.id, item.label] as const)));

export function knownCarFeatures(ids: unknown) {
  const list = Array.isArray(ids) ? ids : [];
  const picked: string[] = [];
  const seen = new Set<string>();
  for (const id of list) {
    const key = String(id);
    if (!LABELS.has(key) || seen.has(key)) continue;
    seen.add(key);
    picked.push(key);
  }
  return picked;
}

export function carFeatureLabels(ids: string[]) {
  return knownCarFeatures(ids).map((id) => LABELS.get(id) || id);
}
