import React, { useState } from 'react';
import { useTheme } from '@/contexts/ThemeContext';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { kqAppearance, setKqAppearance } = useTheme();
  const isNight = kqAppearance === 'night';
  const [isPristine, setIsPristine] = useState(true);

  const handleToggle = () => {
    setIsPristine(false);
    setKqAppearance(isNight ? 'day' : 'night');
  };

  return (
    <label
      className={`tilt-toggle ${isPristine ? 'tilt-toggle--pristine' : ''} ${className}`}
      title={isNight ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      <input
        className="tilt-toggle__input"
        type="checkbox"
        checked={!isNight}
        onChange={handleToggle}
        aria-label={isNight ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      />
      <span className="tilt-toggle__input-ball">
        <span className="tilt-toggle__sr">
          {isNight ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        </span>
      </span>
    </label>
  );
};
