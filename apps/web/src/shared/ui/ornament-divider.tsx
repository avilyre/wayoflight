export function OrnamentDivider() {
  return (
    <div
      className="flex items-center gap-3 text-[var(--gold-light)]"
      aria-hidden="true"
    >
      <span className="block h-px w-12 bg-[var(--gold-dark)]" />
      <span className="text-lg leading-none">✦</span>
      <span className="block h-px w-12 bg-[var(--gold-dark)]" />
    </div>
  )
}
