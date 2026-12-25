import { cn } from '@/shared/lib/cn'
import { getGameImage } from '@/shared/lib/game-images'
import '@/shared/redesign/redesign-tokens.css'

export function MainMenuRingRedesign({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none relative aspect-square w-[min(72vw,16.5rem)] rounded-full shadow-[var(--shadow-ornament)]',
        className,
      )}
    >
      <div className="absolute inset-[10%] overflow-hidden rounded-full">
        <img
          src={getGameImage('city', 'entrance')}
          alt=""
          className="size-full scale-105 object-cover object-[center_42%]"
        />
        <span className="rd-menu-medallion-vignette absolute inset-0" />
      </div>

      <svg
        viewBox="0 0 320 320"
        fill="none"
        className="relative z-10 size-full overflow-visible"
      >
        <circle
          cx="160"
          cy="160"
          r="148"
          stroke="var(--bronze-highlight)"
          strokeOpacity="0.6"
          strokeWidth="1.25"
        />
        <g className="rd-menu-ring-spin">
          <circle
            cx="160"
            cy="160"
            r="142"
            stroke="var(--gold-primary)"
            strokeOpacity="0.38"
            strokeWidth="0.75"
            strokeDasharray="36 14 6 14"
          />
          <circle
            cx="160"
            cy="160"
            r="134"
            stroke="var(--gold-primary)"
            strokeOpacity="0.3"
            strokeWidth="4"
            strokeDasharray="1 5.5"
          />
        </g>
        <g className="rd-menu-ring-counter-spin">
          <circle
            cx="160"
            cy="160"
            r="116"
            stroke="var(--gold-dark)"
            strokeOpacity="0.38"
            strokeWidth="1"
            strokeDasharray="24 10 4 10"
          />
          <circle
            cx="160"
            cy="160"
            r="92"
            stroke="var(--bronze-highlight)"
            strokeOpacity="0.2"
            strokeWidth="0.75"
            strokeDasharray="14 8"
          />
        </g>
        <polygon
          points="160,3 164,14 160,25 156,14"
          fill="var(--gold-light)"
          fillOpacity="0.85"
        />
        <polygon
          points="160,295 164,306 160,317 156,306"
          fill="var(--gold-light)"
          fillOpacity="0.85"
        />
        <polygon
          points="3,160 14,156 25,160 14,164"
          fill="var(--gold-primary)"
          fillOpacity="0.7"
        />
        <polygon
          points="262,160 270,157 278,160 270,163"
          fill="var(--gold-primary)"
          fillOpacity="0.45"
        />
        <circle
          cx="266.5"
          cy="57.2"
          r="2.75"
          fill="var(--gold-light)"
          stroke="var(--bronze-deep)"
          strokeWidth="1"
        />
        <circle
          cx="299.9"
          cy="111.8"
          r="3.25"
          fill="var(--gold-light)"
          stroke="var(--bronze-deep)"
          strokeWidth="1"
        />
        <circle
          cx="299.9"
          cy="208.2"
          r="3.25"
          fill="var(--gold-light)"
          stroke="var(--bronze-deep)"
          strokeWidth="1"
        />
      </svg>
    </div>
  )
}
