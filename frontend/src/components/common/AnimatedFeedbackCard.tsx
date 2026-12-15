import React from 'react';

export type FeedbackCardVariant = 'success' | 'working' | 'error';

interface AnimatedFeedbackCardProps {
  variant: FeedbackCardVariant;
  title?: string;
  message?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimary?: () => void;
  onSecondary?: () => void;
  className?: string;
}

const DEFAULT_COPY: Record<FeedbackCardVariant, { title: string; message: string }> = {
  success: {
    title: 'Success!',
    message: 'You’re all set. Everything has been saved.',
  },
  working: {
    title: 'Working on it!',
    message: 'It’s taking a little longer than normal this time.',
  },
  error: {
    title: 'Whoops!',
    message: 'We were unable to complete your request.',
  },
};

export const AnimatedFeedbackCard: React.FC<AnimatedFeedbackCardProps> = ({
  variant,
  title,
  message,
  primaryLabel,
  secondaryLabel,
  onPrimary,
  onSecondary,
  className = '',
}) => {
  const copy = DEFAULT_COPY[variant];
  const resolvedTitle = title ?? copy.title;
  const resolvedMessage = message ?? copy.message;

  const hasTwoButtons = variant === 'success' && Boolean(onPrimary && onSecondary);

  return (
    <div className={`kq-flash-wrap ${className}`}>
      <div className={`kq-flash ${variant} ${hasTwoButtons ? 'kq-flash-two-btns' : ''}`}>
        <div className="kq-flash-bg" aria-hidden="true">
          <div className="kq-flash-bg-icon" />
          <div className="kq-flash-bg-btns" />
        </div>

        <div className="kq-flash-inside">
          <figure className="kq-flash-icon" aria-hidden="true">
            {variant === 'success' && (
              <svg viewBox="0 0 84 84">
                <g fill="none">
                  <circle fill="#BDE3CA" cx="42" cy="42" r="42" />
                  <path
                    d="M30,62 C33.0710678,65.0710678 37.3137085,66.9705627 42,66.9705627 C46.6862915,66.9705627 50.9289322,65.0710678 54,62"
                    stroke="#5FB67D"
                    strokeWidth="5"
                  />
                  <circle fill="#5FB67D" cx="30" cy="42" r="3" />
                  <circle fill="#5FB67D" cx="54" cy="42" r="3" />
                </g>
              </svg>
            )}

            {variant === 'working' && (
              <svg viewBox="0 0 84 84">
                <g fill="none">
                  <circle fill="#EEE5C6" cx="42" cy="42" r="42" />
                  <circle stroke="#E1C55E" strokeWidth="5" cx="42" cy="63" r="7" />
                  <circle fill="#E1C55E" cx="30" cy="42" r="3" />
                  <circle fill="#E1C55E" cx="54" cy="42" r="3" />
                </g>
              </svg>
            )}

            {variant === 'error' && (
              <svg viewBox="0 0 84 84">
                <g fill="none">
                  <circle fill="#F4B6BA" cx="42" cy="42" r="42" />
                  <path
                    d="M30,65 C33.0710678,61.9107443 37.3137085,60 42,60 C46.6862915,60 50.9289322,61.9107443 54,65"
                    stroke="#C46465"
                    strokeWidth="5"
                  />
                  <circle fill="#C46465" cx="30" cy="45" r="3" />
                  <circle fill="#C46465" cx="54" cy="45" r="3" />
                </g>
              </svg>
            )}
          </figure>

          <div>
            <h2>{resolvedTitle}</h2>
            <p>{resolvedMessage}</p>
          </div>

          <div className="kq-flash-btns">
            {variant === 'success' && (
              <>
                {onPrimary && (
                  <button type="button" onClick={onPrimary}>
                    <svg viewBox="0 0 56 56" aria-hidden="true">
                      <polyline
                        points="16 29.4852814 24.4852814 37.9705627 41.4852814 21"
                        fill="none"
                        strokeWidth="4"
                        stroke="#5FB67D"
                      />
                    </svg>
                    <span>{primaryLabel || 'Done'}</span>
                  </button>
                )}
                {onSecondary && (
                  <button type="button" onClick={onSecondary}>
                    <svg viewBox="0 0 56 56" aria-hidden="true">
                      <g fill="none" stroke="#ADBBB2" strokeWidth="4">
                        <polyline points="31.5147186 19.5147186 40 28 31.5147186 36.4852814" />
                        <line x1="40" x2="16" y1="28" y2="28" />
                      </g>
                    </svg>
                    <span>{secondaryLabel || 'Skip'}</span>
                  </button>
                )}
                {!onPrimary && !onSecondary && (
                  <button type="button" aria-label="Success">
                    <svg viewBox="0 0 56 56" aria-hidden="true">
                      <polyline
                        points="16 29.4852814 24.4852814 37.9705627 41.4852814 21"
                        fill="none"
                        strokeWidth="4"
                        stroke="#5FB67D"
                      />
                    </svg>
                    <span>{primaryLabel || 'Done'}</span>
                  </button>
                )}
              </>
            )}

            {variant === 'working' && (
              <button type="button" aria-label="Working">
                <svg viewBox="0 0 56 56" aria-hidden="true">
                  <g fill="#E1C55E">
                    <circle cx="16" cy="28" r="3" />
                    <circle cx="28" cy="28" r="3" />
                    <circle cx="40" cy="28" r="3" />
                  </g>
                </svg>
              </button>
            )}

            {variant === 'error' && (
              <button type="button" onClick={onPrimary}>
                <svg viewBox="0 0 56 56" aria-hidden="true">
                  <g fill="none" strokeWidth="4" stroke="#C46465">
                    <path d="M28,15 C20.8202983,15 15,20.8202983 15,28 C15,35.1797017 20.8202983,41 28,41 C35.1797017,41 41,35.1797017 41,28 C41,26.2373929 40.649213,24.5567164 40.0136429,23.0239745" />
                    <polyline points="19.8973389 11.0570105 27.9864853 15.0023508 24.041145 23.0914972" />
                  </g>
                </svg>
                <span>{primaryLabel || 'Try again'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
