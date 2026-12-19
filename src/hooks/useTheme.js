import { useEffect } from 'react';
import { applyTheme } from '../utils/theme';

export function useTheme(theme) {
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
}