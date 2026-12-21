import { useFeedbackActivity } from './game-feedback'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import './activity-overlay.css'

export function ActivityOverlay({
  subtitle,
  heading,
  image,
  imageAlt,
  statusLabel,
}: {
  subtitle?: string
  heading: string
  image?: string
  imageAlt: string
  statusLabel: string
}) {
  useFeedbackActivity()
  return (
    <FeedbackOverlay
      subtitle={subtitle}
      heading={heading}
      mode="temporary"
      closeLabel=""
      onClose={() => {}}
    >
      <div role="status" aria-label={statusLabel} tabIndex={-1} autoFocus>
        <div className="relative mt-4 h-44 overflow-hidden rounded-[var(--rounded-lg)]">
          <img
            src={image}
            alt={imageAlt}
            className="activity-image size-full object-cover"
          />
        </div>
        <div className="mt-5 flex justify-center gap-2.5" aria-hidden="true">
          <i className="activity-dot" />
          <i className="activity-dot" />
          <i className="activity-dot" />
        </div>
      </div>
    </FeedbackOverlay>
  )
}
