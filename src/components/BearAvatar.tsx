import { memo, useEffect, useRef, useState } from 'react';

interface BearAvatarProps {
  currentImage: string;
  size?: number;
}

const BearAvatar = memo(function BearAvatar({ currentImage, size = 130 }: BearAvatarProps) {
  const [displayedImage, setDisplayedImage] = useState(currentImage);
  const [previousImage, setPreviousImage] = useState<string | null>(null);
  const [transitionStarted, setTransitionStarted] = useState(true);
  const displayedImageRef = useRef(currentImage);

  useEffect(() => {
    if (currentImage === displayedImageRef.current) {
      return;
    }

    setPreviousImage(displayedImageRef.current);
    displayedImageRef.current = currentImage;
    setDisplayedImage(currentImage);
    setTransitionStarted(false);

    const frame = requestAnimationFrame(() => setTransitionStarted(true));
    const timeout = window.setTimeout(() => setPreviousImage(null), 120);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [currentImage]);

  return (
    <span className="relative block" style={{ width: size, height: size }}>
      {previousImage && (
        <img
          src={previousImage}
          className="absolute inset-0 rounded-full object-contain transition-opacity duration-100 ease-out motion-reduce:transition-none"
          width={size}
          height={size}
          style={{ opacity: transitionStarted ? 0 : 1 }}
          aria-hidden="true"
          alt=""
        />
      )}
      <img
        src={displayedImage}
        className="absolute inset-0 rounded-full object-contain transition-opacity duration-100 ease-out motion-reduce:transition-none"
        width={size}
        height={size}
        style={{ opacity: previousImage ? (transitionStarted ? 1 : 0) : 1 }}
        tabIndex={-1}
        alt="Animated bear avatar"
      />
    </span>
  );
});

export default BearAvatar;
