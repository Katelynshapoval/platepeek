// True if the phone is set to show less movement.
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The strong curve that the styles use too.
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

const COLORS = ['fill-coral', 'fill-honey', 'fill-peach', 'fill-sage'];
const FLOWER =
  '<circle cx="12" cy="6" r="4.6"/><circle cx="17.7" cy="10.2" r="4.6"/><circle cx="15.5" cy="16.9" r="4.6"/><circle cx="8.5" cy="16.9" r="4.6"/><circle cx="6.3" cy="10.2" r="4.6"/><circle cx="12" cy="12" r="3" class="fill-milk"/>';

type Burst = { amount: number; distance: number; size: number };

// Little flowers fly out from behind something, for moments worth a smile. They never take a tap.
export function burst(from: Element, { amount, distance, size }: Burst) {
  if (isCalm()) return;
  const { left, top, width, height } = from.getBoundingClientRect();
  for (let index = 0; index < amount; index++) {
    const flower = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    flower.setAttribute('viewBox', '0 0 24 24');
    flower.setAttribute('aria-hidden', 'true');
    flower.setAttribute('class', `pointer-events-none fixed z-50 ${COLORS[index % COLORS.length]}`);
    flower.innerHTML = FLOWER;
    flower.style.width = `${size}px`;
    flower.style.left = `${left + width / 2 - size / 2}px`;
    flower.style.top = `${top + height / 2 - size / 2}px`;
    document.body.append(flower);
    // All around, each one a little further or nearer than its neighbour.
    const angle = (index / amount) * Math.PI * 2 - Math.PI / 2;
    const far = distance * (index % 2 ? 1 : 0.72);
    const end = `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far}px)`;
    flower
      .animate(
        [
          { transform: 'scale(0.5)', opacity: 1 },
          { transform: `${end} scale(1) rotate(60deg)`, opacity: 1, offset: 0.6 },
          { transform: `${end} scale(0.8) rotate(90deg)`, opacity: 0 },
        ],
        { duration: 700, easing: EASE_OUT, fill: 'both' },
      )
      .finished.catch(() => {})
      .finally(() => flower.remove());
  }
}

// One happy beat of a heart with a few flowers. Taking a heart away stays quiet.
export function beat(button: HTMLElement) {
  if (isCalm()) return;
  const heart = button.querySelector('svg');
  if (!heart) return;
  heart.animate(
    { transform: ['scale(1)', 'scale(1.3)', 'scale(0.92)', 'scale(1)'] },
    { duration: 380, easing: EASE_OUT },
  );
  burst(heart, { amount: 6, distance: 34, size: 11 });
}
