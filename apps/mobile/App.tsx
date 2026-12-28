// App.tsx
import 'react-native-get-random-values';

import React, { useEffect, useRef, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  View,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Animated,
  LayoutChangeEvent,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_BOTTOM } from './constants/layout';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import Icon, { Icons } from './components/Icons';

import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import EventsScreen from './screens/EventsScreen';
import RecommendedScreen from './screens/RecommendedScreen';
import EventDetailScreen from './screens/EventDetailScreen';
import MapScreen from './screens/MapScreen';
import ProfileScreen from './screens/ProfileScreen';
import AnnouncementsScreen from './screens/AnnouncementsScreen';
import FavoritesScreen from './screens/FavoritesScreen';
import ChatScreen from './screens/ChatScreen';
import ChatInfoScreen from './screens/ChatInfoScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import MyEventDetailScreen from './screens/MyEventDetailScreen';
import EditEventScreen from './screens/EditEventScreen';
import CreateEventScreen from './screens/CreateEventScreen';
import ApplicationsScreen from './screens/ApplicationsScreen';
import CreatorEventsScreen from './screens/CreatorEventsScreen';
import SettingsScreen from './screens/SettingsScreen';
import ArchivedEventsScreen from './screens/ArchivedEventsScreen';
import { getAuthToken, getProfile, isDevLoginEnabled, loginAsDevUser, logoutUser } from './api/api';
import LiquidGlass from './components/LiquidGlass';
import { AppThemeProvider, useAppTheme } from './theme/AppThemeContext';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;

  Events: undefined;
  Recommended: undefined;

  EventDetail: { item: any };
  Map: { eventCoordinates?: string; eventName?: string; eventId?: number };

  Announcements: undefined;
  Profile: undefined;
  Favorites: undefined;
  Chat: undefined;
  ChatInfo: { chatId: number; eventName: string; members?: any[] };
  Notifications: undefined;

  MyEventDetail: { item: any; fromArchive?: boolean };
  EditEvent: { item: any };
  CreateEvent: undefined;
  ArchivedEvents: undefined;
  Applications: undefined;
  Settings: undefined;

  CreatorEvents: { creatorId: number; creatorName?: string };
};

const Stack = createStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

type TabItem = {
  label: string;
  route: keyof RootStackParamList;
  iconName: string;
  iconType: any;
  activeColor?: string;
  badge?: number;
};

const tabs: TabItem[] = [
  {
    label: 'События',
    iconName: 'search',
    iconType: Icons.Feather,
    activeColor: '#007bff',
    route: 'Events',
  },
  {
    label: 'Избранное',
    iconName: 'heart',
    iconType: Icons.Feather,
    activeColor: '#ff3b30',
    route: 'Favorites',
  },
  {
    label: 'Объявления',
    iconName: 'file-text',
    iconType: Icons.Feather,
    activeColor: '#34c759',
    route: 'Announcements',
  },
  {
    label: 'Чат',
    iconName: 'message-circle',
    iconType: Icons.Feather,
    activeColor: '#5856d6',
    route: 'Chat',
    badge: 0,
  },
  {
    label: 'Профиль',
    iconName: 'user',
    iconType: Icons.Feather,
    activeColor: '#8e8e93',
    route: 'Profile',
  },
];

const TAB_ROUTES: Array<keyof RootStackParamList> = ['Events', 'Favorites', 'Announcements', 'Chat', 'Profile'];

const ROUTE_TO_TAB: Partial<Record<keyof RootStackParamList, keyof RootStackParamList>> = {
  Recommended: 'Events',
  Notifications: 'Events',
  CreateEvent: 'Announcements',
  MyEventDetail: 'Announcements',
  EditEvent: 'Announcements',
  ArchivedEvents: 'Announcements',
  Applications: 'Profile',
  Settings: 'Profile',
  CreatorEvents: 'Events',
  Map: 'Events',
};

const HIDE_TAB_BAR_ROUTES: Array<keyof RootStackParamList> = ['Login', 'Register'];

const BottomTabBar = ({
  currentRoute,
  webFrameWidth,
  eventsHome,
}: {
  currentRoute?: keyof RootStackParamList;
  webFrameWidth?: number;
  eventsHome: boolean;
}) => {
  const { colors, themeId } = useAppTheme();
  const { bottom: safeBottom } = useSafeAreaInsets();
  const activeRoute = currentRoute || 'Events';
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.route === activeRoute));
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const activeIndexAnim = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    Animated.spring(activeIndexAnim, {
      toValue: activeIndex,
      useNativeDriver: true,
      tension: 110,
      friction: 14,
    }).start();
  }, [activeIndex, activeIndexAnim]);

  const slotWidth = tabBarWidth > 0 ? tabBarWidth / tabs.length : 0;
  const rollingTranslateX = activeIndexAnim.interpolate({
    inputRange: tabs.map((_, idx) => idx),
    outputRange: tabs.map((_, idx) => idx * slotWidth),
  });

  const handleTabPress = (route: keyof RootStackParamList) => {
    if (!navigationRef.isReady()) return;
    if (route === activeRoute) return;
    navigationRef.current?.navigate(route as never);
  };
  const homeGreen = themeId === 'dark' ? '#A4E8B4' : '#176332';

  return (
    <View
      style={[
        styles.tabBarContainer,
        { bottom: TAB_BAR_BOTTOM + safeBottom },
        Platform.OS === 'web' && styles.tabBarContainerWeb,
        Platform.OS === 'web' &&
          !!webFrameWidth && {
            width: webFrameWidth,
            left: '50%',
            right: undefined,
            marginLeft: -webFrameWidth / 2,
          },
      ]}
      pointerEvents="box-none"
    >
      <LiquidGlass
        style={[styles.tabBarShell, eventsHome && {
          backgroundColor: themeId === 'dark' ? 'rgba(32,43,51,0.96)' : 'rgba(245,248,251,0.93)',
          borderColor: themeId === 'dark' ? '#394A51' : '#FFFFFF',
        }]}
        intensity={eventsHome ? 12 : 30}
        borderRadius={33}
        variant="frosted"
        pointerEvents="box-none"
      >
        <View
          style={styles.tabBar}
          pointerEvents="box-none"
          onLayout={(event: LayoutChangeEvent) => setTabBarWidth(event.nativeEvent.layout.width)}
        >
          {!eventsHome && tabBarWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.tabRollingIndicator,
                {
                  width: slotWidth,
                  transform: [{ translateX: rollingTranslateX }],
                },
              ]}
            />
          )}
          {tabs.map((tab) => {
            const isActive = tab.route === activeRoute;
            const color = isActive ? (eventsHome ? homeGreen : (tab.activeColor ?? colors.accent)) : colors.textPrimary;
            const center = eventsHome && tab.route === 'Announcements';

            return (
              <TouchableOpacity
                key={tab.route}
                accessibilityRole="button"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                style={[styles.tabItem, eventsHome && styles.homeTabItem]}
                activeOpacity={0.75}
                onPress={() => handleTabPress(tab.route)}
              >
                <View style={[styles.iconContainer, center && styles.homeCenterIcon]}>
                  <Icon
                    type={tab.iconType}
                    name={eventsHome && tab.route === 'Events' ? 'home' : tab.iconName}
                    color={center ? '#FFFFFF' : color}
                    size={eventsHome ? 21 : 28}
                  />

                  {!!tab.badge && tab.badge > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{tab.badge > 99 ? '99+' : tab.badge}</Text>
                    </View>
                  )}
                </View>
                {eventsHome && <Text numberOfLines={1} style={[styles.homeTabLabel, { color }]}>{tab.label}</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      </LiquidGlass>
    </View>
  );
};

function ThemedBootView() {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.accent} />
    </SafeAreaView>
  );
}

function ThemedMainApp({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [routeName, setRouteName] = useState<string | undefined>(undefined);
  const [lastTabRoute, setLastTabRoute] = useState<keyof RootStackParamList>('Events');
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const webFrameWidth = Platform.OS === 'web' ? width : undefined;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const body = globalThis.document?.body;
    const html = globalThis.document?.documentElement;
    const viewport = globalThis.document?.querySelector?.('meta[name="viewport"]') as
      | HTMLMetaElement
      | undefined;
    if (!body || !html) return;
    body.style.margin = '0';
    body.style.backgroundColor = colors.background;
    html.style.backgroundColor = colors.background;
    if (viewport) {
      viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
    }
  }, [colors.background]);

  return (
    <SafeAreaView
      style={[styles.container, Platform.OS === 'web' && styles.containerWeb, { backgroundColor: colors.background }]}
    >
      <View style={styles.navigationRoot}>
        <NavigationContainer
          ref={navigationRef}
          onReady={() => {
            const current = navigationRef.getCurrentRoute()?.name as keyof RootStackParamList | undefined;
            setRouteName(current);
            if (current && TAB_ROUTES.includes(current)) setLastTabRoute(current);
          }}
          onStateChange={() => {
            const current = navigationRef.getCurrentRoute()?.name as keyof RootStackParamList | undefined;
            setRouteName(current);
            if (current && TAB_ROUTES.includes(current)) setLastTabRoute(current);
          }}
        >
          <View
            style={[
              styles.navShell,
              Platform.OS === 'web' && webFrameWidth ? { width: webFrameWidth, alignSelf: 'center' } : null,
            ]}
          >
        <Stack.Navigator
          initialRouteName={isAuthenticated ? 'Events' : 'Login'}
          screenOptions={({ route }) => ({
            ...(Platform.OS === 'web'
              ? { cardStyle: { flex: 1, minHeight: 0 } }
              : {}),
            headerStyle: {
              borderBottomWidth: 0,
              elevation: 0,
              shadowColor: 'transparent',
              shadowOpacity: 0,
              shadowOffset: { width: 0, height: 0 },
              shadowRadius: 0,
              paddingTop: 6,
              height: 96,
            },
            headerShadowVisible: false,
            animationEnabled: true,
            ...(TAB_ROUTES.includes(route.name as keyof RootStackParamList)
              ? {
                  gestureEnabled: false,
                  cardStyleInterpolator: CardStyleInterpolators.forFadeFromBottomAndroid,
                }
              : {}),
          })}
        >
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />

          <Stack.Screen
            name="Register"
            component={RegisterScreen}
            options={{ headerShown: false }}
          />

          {/* ✅ EVENTS — БЕЗ PanGestureHandler (скролл не ломаем) */}
          <Stack.Screen
            name="Events"
            component={EventsScreen}
            options={{ headerShown: false }}
          />

          {/* ✅ RECOMMENDED — открывается "слайдом" */}
          <Stack.Screen
            name="Recommended"
            component={RecommendedScreen}
            options={{
              headerShown: false,
              gestureEnabled: true,
              gestureDirection: 'horizontal',
              cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
            }}
          />

          <Stack.Screen
            name="EventDetail"
            component={EventDetailScreen}
            options={{
              headerShown: false,
              gestureEnabled: true,
              animation: 'none',
            }}
          />

          <Stack.Screen name="Map" component={MapScreen} options={{ headerShown: false }} />

          <Stack.Screen
            name="Announcements"
            component={AnnouncementsScreen}
            options={{ headerShown: false }}
          />

          <Stack.Screen name="Profile" component={ProfileScreen} options={{ headerShown: false }} />

          <Stack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: false }} />

          <Stack.Screen name="Favorites" component={FavoritesScreen} options={{ headerShown: false }} />

          <Stack.Screen name="Chat" component={ChatScreen} options={{ headerShown: false }} />
          <Stack.Screen name="ChatInfo" component={ChatInfoScreen} options={{ headerShown: false }} />

          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{
              headerShown: false,
              gestureEnabled: true,
              gestureDirection: 'horizontal',
              cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
            }}
          />

          <Stack.Screen
            name="CreatorEvents"
            component={CreatorEventsScreen}
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="MyEventDetail"
            component={MyEventDetailScreen}
            options={{
              headerShown: false,
              gestureEnabled: true,
              animation: 'none',
            }}
          />

          <Stack.Screen
            name="EditEvent"
            component={EditEventScreen}
            options={{
              headerShown: false,
              gestureEnabled: true,
              ...(Platform.OS === 'web' ? { cardStyle: { flex: 1, minHeight: 0 } } : {}),
            }}
          />

          <Stack.Screen
            name="CreateEvent"
            component={CreateEventScreen}
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="ArchivedEvents"
            component={ArchivedEventsScreen}
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="Applications"
            component={ApplicationsScreen}
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
          </View>

          {routeName && !HIDE_TAB_BAR_ROUTES.includes(routeName as keyof RootStackParamList) && (
            <BottomTabBar
              eventsHome={routeName === 'Events'}
              webFrameWidth={routeName === 'Events' && webFrameWidth ? Math.min(webFrameWidth, 780) : webFrameWidth}
              currentRoute={
                (TAB_ROUTES.includes(routeName as keyof RootStackParamList)
                  ? (routeName as keyof RootStackParamList)
                  : ROUTE_TO_TAB[routeName as keyof RootStackParamList]) ?? lastTabRoute
              }
            />
          )}
        </NavigationContainer>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const finish = () => {
      if (!cancelled) setBootstrapping(false);
    };

    (async () => {
      try {
        if (isDevLoginEnabled) {
          await loginAsDevUser();
        } else if (!(await getAuthToken())) {
          return;
        }

        await Promise.race([
          getProfile(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Проверка сессии: таймаут. Запустите backend на :8000')), 12000),
          ),
        ]);
        if (!cancelled) setIsAuthenticated(true);
      } catch {
        await logoutUser();
        if (!cancelled) setIsAuthenticated(false);
      } finally {
        finish();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        {bootstrapping ? <ThemedBootView /> : <ThemedMainApp isAuthenticated={isAuthenticated} />}
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
  },
  /**
   * Web: фиксируем высоту окна и не даём скроллить document (таб-бар fixed).
   * minHeight: 0 — иначе flex-цепочка не сжимается и FlatList внутри не получает скролл.
   */
  containerWeb: {
    height: '100dvh',
    maxHeight: '100dvh',
    minHeight: 0,
    overflow: 'hidden',
  },
  /** Обертка вокруг NavigationContainer: flex + minHeight 0 обязательны для web + скролл */
  navigationRoot: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
  navShell: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    ...(Platform.OS === 'web' ? { overflow: 'hidden' } : { overflow: 'hidden' }),
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  tabBarContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 20,
    backgroundColor: 'transparent',
    paddingHorizontal: 18,
    paddingTop: 0,
    paddingBottom: 0,
  },
  tabBarContainerWeb: {
    position: 'fixed',
  },

  tabBarShell: {
    height: 66,
    paddingHorizontal: 8,
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '100%',
    borderRadius: 33,
    overflow: 'hidden',
  },

  tabItem: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    overflow: 'hidden',
  },
  tabRollingIndicator: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    borderRadius: 27,
    backgroundColor: 'rgba(96, 197, 255, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },

  iconContainer: {
    position: 'relative',
    zIndex: 1,
  },
  homeCenterIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#21773B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeTabLabel: { fontSize: 10, fontWeight: '600', marginTop: 3 },
  homeTabItem: { height: 56, paddingVertical: 2, overflow: 'visible' },

  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    backgroundColor: '#ff3b30',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },

  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 10,
  },

});
