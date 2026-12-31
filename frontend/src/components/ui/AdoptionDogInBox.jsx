import React, { useState } from 'react'
import '../../styles/adoptionDog.css'

/**
 * AdoptionDogInBox Component
 * Animated Corgi Puppy popping out of a cardboard adoption box with a bone.
 * Recreates the iconic PawHub adoption illustration with full CSS micro-animations.
 *
 * @param {Object} props
 * @param {number} [props.size=120] - Size in pixels
 * @param {boolean} [props.showBadge=true] - Whether to show the green "ADOPTION" pill badge
 * @param {string} [props.badgeText='ADOPTION'] - Custom badge text
 * @param {string} [props.className=''] - Custom CSS classes
 * @param {Object} [props.style={}] - Inline styles
 * @param {Function} [props.onClick] - Click handler
 */
export default function AdoptionDogInBox({
  size = 120,
  showBadge = false,
  badgeText = 'ADOPTION',
  className = '',
  style = {},
  onClick,
}) {
  const [isHovered, setIsHovered] = useState(false)
  const [isClicked, setIsClicked] = useState(false)

  const handleClick = (e) => {
    setIsClicked(true)
    setTimeout(() => setIsClicked(false), 600)
    if (onClick) onClick(e)
  }

  return (
    <div
      className={`adoption-dog-box-container ${isHovered ? 'is-hovered' : ''} ${isClicked ? 'is-clicked' : ''} ${className}`}
      style={{
        width: size,
        height: showBadge ? size * 1.3 : size,
        ...style,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      title="PawHub Adoption Companion"
    >
      {showBadge && (
        <div className="adoption-badge-pill">
          <span className="adoption-badge-dot" />
          <span className="adoption-badge-text">{badgeText}</span>
        </div>
      )}

      <div className="adoption-dog-stage" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 200 240"
          className="adoption-dog-svg"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Box Gradient */}
            <linearGradient id="corgiBoxGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>

            {/* Box Flap Gradient */}
            <linearGradient id="corgiFlapGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>

            {/* Dog Fur Gradient */}
            <linearGradient id="corgiFurGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e39179" />
              <stop offset="100%" stopColor="#c26247" />
            </linearGradient>

            {/* Inner Ear Gradient */}
            <linearGradient id="corgiEarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#fb7185" />
            </linearGradient>

            {/* Bone Glow Filter */}
            <filter id="boneGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.15" />
            </filter>
          </defs>

          {/* ── Ground Contact Shadow ── */}
          <ellipse
            cx="100"
            cy="230"
            rx="55"
            ry="7"
            className="dog-ground-shadow"
            fill="#1e293b"
            opacity="0.25"
          />

          {/* ── Dog Character Group (Bobs up/down) ── */}
          <g className="dog-character-group">
            {/* Left Ear */}
            <g className="dog-ear-left">
              <path
                d="M 58 80 C 45 45 60 22 76 34 C 84 41 85 64 80 82 Z"
                fill="url(#corgiFurGrad)"
                stroke="#18181b"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <path
                d="M 64 74 C 54 48 65 32 74 40 C 78 45 77 62 74 74 Z"
                fill="url(#corgiEarGrad)"
                stroke="#18181b"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>

            {/* Right Ear */}
            <g className="dog-ear-right">
              <path
                d="M 142 80 C 155 45 140 22 124 34 C 116 41 115 64 120 82 Z"
                fill="url(#corgiFurGrad)"
                stroke="#18181b"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <path
                d="M 136 74 C 146 48 135 32 126 40 C 122 45 123 62 126 74 Z"
                fill="url(#corgiEarGrad)"
                stroke="#18181b"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>

            {/* Dog Head Base */}
            <g className="dog-head-group">
              <ellipse
                cx="100"
                cy="88"
                rx="42"
                ry="38"
                fill="url(#corgiFurGrad)"
                stroke="#18181b"
                strokeWidth="4.5"
              />

              {/* White Muzzle & Forehead Blaze */}
              <path
                d="M 94 56 C 97 56 103 56 106 56 C 108 68 124 74 124 94 C 124 114 76 114 76 94 C 76 74 92 68 94 56 Z"
                fill="#ffffff"
                stroke="#18181b"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />

              {/* Eyes */}
              <g className="dog-eyes-group">
                {/* Left Eye */}
                <g className="dog-eye-left">
                  <ellipse cx="84" cy="84" rx="6" ry="7.5" fill="#18181b" />
                  <circle cx="86" cy="82" r="2.5" fill="#ffffff" />
                  <circle cx="82.5" cy="87" r="1.2" fill="#ffffff" />
                </g>
                {/* Right Eye */}
                <g className="dog-eye-right">
                  <ellipse cx="116" cy="84" rx="6" ry="7.5" fill="#18181b" />
                  <circle cx="118" cy="82" r="2.5" fill="#ffffff" />
                  <circle cx="114.5" cy="87" r="1.2" fill="#ffffff" />
                </g>
              </g>

              {/* Nose */}
              <path
                d="M 95 92 C 95 89 105 89 105 92 C 105 96 95 96 95 92 Z"
                fill="#18181b"
              />

              {/* Smiling Mouth & Tongue */}
              <path
                d="M 93 96 Q 100 101 100 97 Q 100 101 107 96"
                fill="none"
                stroke="#18181b"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M 97 99 Q 100 108 103 99 Z"
                fill="#fb7185"
                stroke="#18181b"
                strokeWidth="2"
              />

              {/* Rosy Cheeks */}
              <ellipse cx="73" cy="94" rx="5" ry="3" fill="#f43f5e" opacity="0.3" />
              <ellipse cx="127" cy="94" rx="5" ry="3" fill="#f43f5e" opacity="0.3" />
            </g>

            {/* Dog Body / Chest inside box */}
            <path
              d="M 72 120 Q 100 135 128 120 L 132 145 L 68 145 Z"
              fill="url(#corgiFurGrad)"
            />
            <path
              d="M 86 118 Q 100 132 114 118 L 118 145 L 82 145 Z"
              fill="#ffffff"
            />
          </g>

          {/* ── Cardboard Box Base ── */}
          <g className="corgi-box-group">
            {/* Box Back Rim Interior */}
            <path
              d="M 52 135 L 148 135 L 144 148 L 56 148 Z"
              fill="#b45309"
              opacity="0.6"
            />

            {/* Box Front Main Body */}
            <path
              d="M 50 142 L 150 142 L 145 225 L 55 225 Z"
              fill="url(#corgiBoxGrad)"
              stroke="#18181b"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />

            {/* Box Top Left Flap (Open) */}
            <path
              d="M 45 126 L 100 126 L 100 144 L 48 144 Z"
              fill="url(#corgiFlapGrad)"
              stroke="#18181b"
              strokeWidth="4"
              strokeLinejoin="round"
            />

            {/* Box Top Right Flap (Open) */}
            <path
              d="M 100 126 L 155 126 L 152 144 L 100 144 Z"
              fill="url(#corgiFlapGrad)"
              stroke="#18181b"
              strokeWidth="4"
              strokeLinejoin="round"
            />

            {/* Center Box Flap Divider */}
            <line
              x1="100"
              y1="126"
              x2="100"
              y2="144"
              stroke="#18181b"
              strokeWidth="3.5"
            />

            {/* White Bone Printed on the Box */}
            <g className="box-bone-icon" filter="url(#boneGlow)">
              {/* Bone Shaft */}
              <rect
                x="84"
                y="178"
                width="32"
                height="10"
                rx="3"
                fill="#ffffff"
                stroke="#18181b"
                strokeWidth="2.5"
              />
              {/* Left Bone Knobs */}
              <circle cx="83" cy="177" r="5" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
              <circle cx="83" cy="189" r="5" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
              {/* Right Bone Knobs */}
              <circle cx="117" cy="177" r="5" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
              <circle cx="117" cy="189" r="5" fill="#ffffff" stroke="#18181b" strokeWidth="2.5" />
            </g>

            {/* White Front Paws Hanging Over Box Edge */}
            <g className="dog-paws-group">
              {/* Left Paw */}
              <ellipse
                cx="74"
                cy="142"
                rx="10"
                ry="8"
                fill="#ffffff"
                stroke="#18181b"
                strokeWidth="3.5"
              />
              <line x1="70" y1="140" x2="70" y2="145" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
              <line x1="78" y1="140" x2="78" y2="145" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />

              {/* Right Paw */}
              <ellipse
                cx="126"
                cy="142"
                rx="10"
                ry="8"
                fill="#ffffff"
                stroke="#18181b"
                strokeWidth="3.5"
              />
              <line x1="122" y1="140" x2="122" y2="145" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
              <line x1="130" y1="140" x2="130" y2="145" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  )
}
