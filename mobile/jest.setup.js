// Jest setup file for Expo / React Native
require('react-native');

jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
  loadAsync: jest.fn().mockResolvedValue(true),
  isLoaded: jest.fn().mockReturnValue(true),
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true),
}));

// In-memory mock for expo-secure-store (variables prefixed with 'mock' are hoisted/permitted by Jest)
const mockSecureStoreMap = new Map();
jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  setItemAsync: jest.fn(async (key, value) => {
    mockSecureStoreMap.set(key, String(value));
  }),
  getItemAsync: jest.fn(async (key) => {
    return mockSecureStoreMap.has(key) ? mockSecureStoreMap.get(key) : null;
  }),
  deleteItemAsync: jest.fn(async (key) => {
    mockSecureStoreMap.delete(key);
  }),
}));

// Standard mock for react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => {
  const inset = { top: 44, right: 0, bottom: 34, left: 0 };
  return {
    SafeAreaProvider: jest.fn(({ children }) => children),
    SafeAreaConsumer: jest.fn(({ children }) => children(inset)),
    SafeAreaView: jest.fn(({ children }) => children),
    useSafeAreaInsets: jest.fn(() => inset),
    useSafeAreaFrame: jest.fn(() => ({ x: 0, y: 0, width: 390, height: 844 })),
  };
});

// Standard mock for expo-image (no JSX to avoid NativeWind babel transform hoisting error)
jest.mock('expo-image', () => {
  const mockReact = require('react');
  return {
    Image: (props) => mockReact.createElement('Image', { testID: 'expo-image', ...props }),
    ImageBackground: (props) => mockReact.createElement('ImageBackground', { testID: 'expo-image-bg', ...props }),
  };
});

jest.setTimeout(15000);
