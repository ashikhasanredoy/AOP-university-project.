import React, { useState, forwardRef, useImperativeHandle, useCallback } from 'react'
import { DotLottieReact } from '@lottiefiles/dotlottie-react'

/**
 * # React Player
 * React component for rendering .lottie and .json animations.
 * Wraps the dotLottie web player with React props, ref access, and event callbacks.
 * Powered by `@lottiefiles/dotlottie-react` (v0.x).
 *
 * Features:
 * - Direct `.lottie` and `.json` animation rendering
 * - Exposes full ref instance access (dotLottie instance)
 * - Playback controls (play, pause, stop, setSpeed, setFrame)
 * - Event callbacks (onPlay, onPause, onComplete, onFrame, onError, onLoad)
 * - Graceful fallback support for offline/loading states
 *
 * @typedef {Object} LottiePlayerProps
 * @property {string|object} src - Path, URL, or JSON data for .lottie / .json
 * @property {boolean} [loop=true] - Loop playback
 * @property {boolean} [autoplay=true] - Autoplay on mount
 * @property {number} [speed=1] - Playback speed multiplier (0.1 - 5)
 * @property {string} [mode='forward'] - Playback mode ('forward' | 'reverse' | 'bounce' | 'reverse-bounce')
 * @property {string} [className=''] - Custom CSS class
 * @property {React.CSSProperties} [style={}] - Inline styles
 * @property {React.ReactNode} [fallback=null] - Component to render on error or loading
 * @property {Function} [onPlay] - Called when animation starts playing
 * @property {Function} [onPause] - Called when animation pauses
 * @property {Function} [onComplete] - Called when animation completes loop/run
 * @property {Function} [onFrame] - Called on each animation frame
 * @property {Function} [onError] - Called on load/render error
 * @property {Function} [onLoad] - Called when animation loads successfully
 * @property {Function} [dotLottieRefCallback] - Direct callback for the dotLottie instance
 */
const LottiePlayer = forwardRef(function LottiePlayer(
  {
    src,
    loop = true,
    autoplay = true,
    speed = 1,
    mode = 'forward',
    className = '',
    style = {},
    fallback = null,
    onPlay,
    onPause,
    onComplete,
    onFrame,
    onError,
    onLoad,
    dotLottieRefCallback,
    ...rest
  },
  ref
) {
  const [hasError, setHasError] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const [dotLottieInstance, setDotLottieInstance] = useState(null)

  // Handle dotLottie ref instance callback
  const handleDotLottieRef = useCallback(
    (instance) => {
      setDotLottieInstance(instance)
      if (dotLottieRefCallback) {
        dotLottieRefCallback(instance)
      }
    },
    [dotLottieRefCallback]
  )

  // Expose convenient imperative player controls through ref
  useImperativeHandle(
    ref,
    () => ({
      play: () => dotLottieInstance?.play(),
      pause: () => dotLottieInstance?.pause(),
      stop: () => dotLottieInstance?.stop(),
      setSpeed: (s) => dotLottieInstance?.setSpeed(s),
      setFrame: (f) => dotLottieInstance?.setFrame(f),
      getDotLottieInstance: () => dotLottieInstance,
      isLoaded,
      hasError,
    }),
    [dotLottieInstance, isLoaded, hasError]
  )

  const handleError = (error) => {
    setHasError(true)
    if (onError) onError(error)
  }

  const handleLoad = () => {
    setIsLoaded(true)
    setHasError(false)
    if (onLoad) onLoad()
  }

  if (hasError && fallback) {
    return <>{fallback}</>
  }

  return (
    <div
      className={`lottie-player-container ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        ...style,
      }}
    >
      <DotLottieReact
        src={src}
        loop={loop}
        autoplay={autoplay}
        speed={speed}
        mode={mode}
        dotLottieRefCallback={handleDotLottieRef}
        onError={handleError}
        onLoad={handleLoad}
        onPlay={onPlay}
        onPause={onPause}
        onComplete={onComplete}
        onFrame={onFrame}
        style={{ width: '100%', height: '100%', ...style }}
        {...rest}
      />
    </div>
  )
})

export default LottiePlayer
