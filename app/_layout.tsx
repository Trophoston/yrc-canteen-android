import AppAlert from '@/src/components/AppAlert';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    'LINESeedSansTH-Regular': require('../assets/font/LINESeedSansTH_A_Rg.ttf'),
    'LINESeedSansTH-Bold': require('../assets/font/LINESeedSansTH_Bd.ttf'),
    'BarlowCondensed-SemiBold': require('../assets/font/BarlowCondensed-SemiBold.ttf'),
  });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  // Keep the initial web tree identical to the statically rendered loading screen.
  if (!loaded && !error && Platform.OS !== 'web') return null;

  return <><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#242323' } }} /><AppAlert /></>;
}
