// Short tips shown during play. The order is the order of importance when several apply at once.
export const TIPS = ['attack', 'grab', 'rise', 'ride', 'shield', 'plate', 'priest', 'barrel', 'nova', 'magic', 'dash', 'charge'] as const;
export type Tip = typeof TIPS[number];
const BUTTONS = { touch: ['ATK', 'JMP', 'MAG', 'PUSH THE STICK FULLY'], pad: ['X', 'A', 'Y', 'PUSH THE STICK FULLY'], keys: ['J', 'K', 'L', 'DOUBLE-TAP A DIRECTION'] };
export function tipText(tip: Tip, device: keyof typeof BUTTONS) {
  const [atk, jump, magic, run] = BUTTONS[device];
  return {
    attack: `TAP ${atk} AGAIN AND AGAIN FOR A COMBO`,
    grab: `${atk} TO STRIKE. PULL BACK AND PRESS ${atk} TO THROW`,
    rise: `KNOCKED DOWN? ${jump} ROLLS YOU UP`,
    ride: 'WALK INTO THE BOAR TO RIDE IT',
    barrel: `${atk} BESIDE A RED BARREL THROWS IT`,
    shield: `HIS SHIELD STOPS SWINGS. GRAB HIM, OR HOLD ${atk}`,
    plate: 'LURE HIM ONTO A GRATE, OR THROW A BARREL AT HIM',
    priest: 'THE PRIEST WARDS AND RAISES THE OTHERS. HIT HIM TO STOP IT',
    nova: `SURROUNDED? ${magic} WITHOUT SHARDS COSTS HEALTH`,
    magic: `${magic} SPENDS YOUR SHARDS ON EVERY FOE`,
    dash: `${run}, THEN ${atk} TO DASH`,
    charge: `HOLD ${atk} AFTER A SWING TO CHARGE A HEAVY BLOW`,
  }[tip];
}
