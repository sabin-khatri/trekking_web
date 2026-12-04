import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

function getDeterministicShuffleOrder(label) {
  const chars = Array.from(label);
  const indices = chars.map((_, index) => index);
  let seed = 0;
  for (let i = 0; i < label.length; i += 1) {
    seed = (seed * 31 + label.charCodeAt(i)) >>> 0;
  }

  for (let i = indices.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const orderMap = new Array(chars.length);
  indices.forEach((charIndex, order) => {
    orderMap[charIndex] = order;
  });
  return orderMap;
}

export function RandomLetterSwap({
  label = '',
  reverse = true,
  transition = { duration: 0.6, type: 'spring' },
  staggerDuration = 0.025,
  className = '',
  hovered: controlledHovered,
  onClick,
  ...props
}) {
  const [internalHovered, setInternalHovered] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const isHovered = controlledHovered !== undefined ? controlledHovered : internalHovered;
  const characters = useMemo(() => Array.from(label), [label]);
  const shuffleOrder = useMemo(() => getDeterministicShuffleOrder(label), [label]);

  if (prefersReducedMotion) {
    return (
      <span className={`inline-flex items-center ${className}`} onClick={onClick} {...props}>
        {label}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden leading-none select-none ${className}`}
      aria-label={label}
      onMouseEnter={() => setInternalHovered(true)}
      onMouseLeave={() => setInternalHovered(false)}
      onFocus={() => setInternalHovered(true)}
      onBlur={() => setInternalHovered(false)}
      onClick={onClick}
      {...props}
    >
      <span className="sr-only">{label}</span>
      {characters.map((letter, index) => {
        const displayChar = letter === ' ' ? '\u00A0' : letter;
        const delay = (shuffleOrder[index] ?? index) * staggerDuration;
        const letterTransition = { ...transition, delay };

        return (
          <span
            key={`${index}-${letter}`}
            aria-hidden="true"
            className="relative inline-flex overflow-hidden"
          >
            <motion.span
              className="inline-block"
              initial={false}
              animate={{
                y: isHovered ? (reverse ? '-100%' : '100%') : '0%',
              }}
              transition={letterTransition}
            >
              {displayChar}
            </motion.span>
            <motion.span
              className="absolute inset-0 inline-block"
              initial={false}
              animate={{
                y: isHovered ? '0%' : reverse ? '100%' : '-100%',
              }}
              transition={letterTransition}
            >
              {displayChar}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

export default RandomLetterSwap;
