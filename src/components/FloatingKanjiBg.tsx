const PARTICLES = [
  { char: '日', left: '6%', duration: '18s', delay: '0s', size: '24px' },
  { char: '火', left: '16%', duration: '22s', delay: '3s', size: '20px' },
  { char: '水', left: '28%', duration: '19s', delay: '6s', size: '26px' },
  { char: '山', left: '42%', duration: '24s', delay: '2s', size: '22px' },
  { char: '道', left: '58%', duration: '21s', delay: '5s', size: '24px' },
  { char: '夢', left: '72%', duration: '20s', delay: '1s', size: '22px' },
  { char: '力', left: '84%', duration: '23s', delay: '4s', size: '20px' },
  { char: '星', left: '93%', duration: '17s', delay: '7s', size: '24px' },
];

export function FloatingKanjiBg() {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="kanji-particle font-jp font-bold absolute -bottom-12 text-[#ea580c]/20 select-none"
          style={{
            left: p.left,
            fontSize: p.size,
            animationDuration: p.duration,
            animationDelay: p.delay,
          }}
        >
          {p.char}
        </span>
      ))}
    </div>
  );
}
