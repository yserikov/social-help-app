import Constants from 'expo-constants';
import { NativeModules } from 'react-native';

/** Expo Go не содержит нативный модуль yamap — используем react-native-maps. */
export function useExpoGoMaps(): boolean {
  if (Constants.appOwnership === 'expo') return true;
  return NativeModules.yamap == null;
}
