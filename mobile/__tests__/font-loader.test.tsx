import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { useLoadedFonts } from '@/hooks/use-loaded-fonts';
import * as SplashScreen from 'expo-splash-screen';

describe('Font Loader Hook', () => {
  test('loads Fraunces, Outfit, and Indic fonts and hides splash screen', () => {
    let hookResult: any;

    function TestComponent() {
      hookResult = useLoadedFonts();
      return null;
    }

    act(() => {
      renderer.create(<TestComponent />);
    });

    expect(hookResult).toBeDefined();
    expect(hookResult.fontsLoaded).toBe(true);
    expect(hookResult.fontError).toBeNull();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });
});
