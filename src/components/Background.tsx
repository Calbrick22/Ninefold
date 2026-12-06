/** Deep shifting gradient with soft, slowly drifting colour orbs. */
export function Background() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(160deg, var(--bg-a) 0%, var(--bg-b) 55%, var(--bg-c) 100%)' }}
      />
      <div
        className="orb"
        style={{
          width: '70vmax',
          height: '70vmax',
          left: '-25vmax',
          top: '-25vmax',
          background: 'radial-gradient(circle, var(--orb-1) 0%, transparent 65%)',
          animation: 'drift-1 38s ease-in-out infinite',
        }}
      />
      <div
        className="orb"
        style={{
          width: '60vmax',
          height: '60vmax',
          right: '-25vmax',
          top: '25vh',
          background: 'radial-gradient(circle, var(--orb-2) 0%, transparent 65%)',
          animation: 'drift-2 46s ease-in-out infinite',
        }}
      />
      <div
        className="orb"
        style={{
          width: '55vmax',
          height: '55vmax',
          left: '-10vmax',
          bottom: '-30vmax',
          background: 'radial-gradient(circle, var(--orb-3) 0%, transparent 65%)',
          animation: 'drift-3 52s ease-in-out infinite',
        }}
      />
    </div>
  )
}
