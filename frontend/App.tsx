// App.tsx
import 'react-native-get-random-values';

import React, { useEffect, useRef, useState } from 'react';
import { SafeAreaView, StyleSheet, View, TouchableOpacity, Text, ActivityIndicator, Animated, LayoutChangeEvent } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
import NotificationsScreen from './screens/NotificationsScreen';
import MyRatingScreen from './screens/MyRatingScreen';
import MyEventDetailScreen from './screens/MyEventDetailScreen';
import CreateEventScreen from './screens/CreateEventScreen';
import ApplicationsScreen from './screens/ApplicationsScreen';
import CreatorEventsScreen from './screens/CreatorEventsScreen';
import { getProfile, logoutUser } from './api/api';
import LiquidGlass from './components/LiquidGlass';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;

  Events: undefined;
  Recommended: undefined;

  EventDetail: { item: any };
  Map: { eventCoordinates: string; eventName: string };

  Announcements: undefined;
  Profile: undefined;
  Favorites: undefined;
  Chat: undefined;
  Notifications: undefined;

  MyRating: undefined;
  MyEventDetail: { item: any };
  CreateEvent: undefined;
  Applications: undefined;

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
  EventDetail: 'Events',
  Notifications: 'Events',
  CreateEvent: 'Announcements',
  MyEventDetail: 'Announcements',
  Applications: 'Profile',
  MyRating: 'Profile',
  CreatorEvents: 'Events',
  Map: 'Events',
};

const HIDE_TAB_BAR_ROUTES: Array<keyof RootStackParamList> = ['Login', 'Register'];

const BottomTabBar = ({ currentRoute }: { currentRoute?: keyof RootStackParamList }) => {
  const activeRoute = currentRoute || 'Events';
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.route === activeRoute));
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const activeIndexAnim = useRef(new Animated.Value(activeIndex)).current;
  const animatedValues = useRef(
    tabs.map((tab) => new Animated.Value(tab.route === activeRoute ? 1 : 0))
  ).current;

  useEffect(() => {
    Animated.spring(activeIndexAnim, {
      toValue: activeIndex,
      useNativeDriver: true,
      tension: 105,
      friction: 14,
    }).start();

    tabs.forEach((tab, idx) => {
      Animated.spring(animatedValues[idx], {
        toValue: idx === activeIndex ? 1 : 0,
        useNativeDriver: true,
        tension: 130,
        friction: 12,
      }).start();
    });
  }, [activeIndex, activeIndexAnim, animatedValues]);

  const innerTabBarWidth = Math.max(tabBarWidth - 16, 0);
  const tabSlotWidth = innerTabBarWidth / tabs.length;
  const rollingTranslateX = activeIndexAnim.interpolate({
    inputRange: tabs.map((_, idx) => idx),
    outputRange: tabs.map((_, idx) => idx * tabSlotWidth),
  });

  const handleTabPress = (route: keyof RootStackParamList) => {
    if (!navigationRef.isReady()) return;
    if (route === activeRoute) return;
    navigationRef.current?.navigate(route as never);
  };

  return (
    <View style={styles.tabBarContainer} pointerEvents="box-none">
      <LiquidGlass
        style={styles.tabBarShell}
        intensity={30}
        borderRadius={33}
        variant="frosted"
        pointerEvents="box-none"
      >
        <View
          style={styles.tabBar}
          pointerEvents="box-none"
          onLayout={(event: LayoutChangeEvent) => setTabBarWidth(event.nativeEvent.layout.width)}
        >

          {tabBarWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.tabRollingIndicator,
                {
                  width: tabSlotWidth,
                  transform: [{ translateX: rollingTranslateX }],
                },
              ]}
            />
          )}

          {tabs.map((tab, idx) => {
            const isActive = idx === activeIndex;
            const color = isActive ? (tab.activeColor || '#007bff') : '#2b160f';
            const progress = animatedValues[idx];
            const iconScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
            const iconTranslateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });

            return (
              <TouchableOpacity
                key={idx}
                style={styles.tabItem}
                activeOpacity={0.75}
                onPress={() => handleTabPress(tab.route)}
              >
                <Animated.View
                  style={[
                    styles.iconContainer,
                    { transform: [{ translateY: iconTranslateY }, { scale: iconScale }] },
                  ]}
                >
                  <Icon
                    type={tab.iconType}
                    name={isActive && tab.route === 'Favorites' ? 'heart' : tab.iconName}
                    color={color}
                    size={28}
                  />

                  {!!tab.badge && tab.badge > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{tab.badge > 99 ? '99+' : tab.badge}</Text>
                    </View>
                  )}
                </Animated.View>
              </TouchableOpacity>
            );
          })}
        </View>
      </LiquidGlass>
    </View>
  );
};

export default function App() {
  const [bootstrapping, setBootstrapping] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [routeName, setRouteName] = useState<string | undefined>(undefined);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
          setIsAuthenticated(false);
          return;
        }

        await getProfile();
        setIsAuthenticated(true);
      } catch (error) {
        await logoutUser();
        setIsAuthenticated(false);
      } finally {
        setBootstrapping(false);
      }
    })();
  }, []);

  if (bootstrapping) {
    return (
      <SafeAreaView style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#007bff" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <NavigationContainer
        ref={navigationRef}
        onReady={() => setRouteName(navigationRef.getCurrentRoute()?.name)}
        onStateChange={() => setRouteName(navigationRef.getCurrentRoute()?.name)}
      >
        <Stack.Navigator
          initialRouteName={isAuthenticated ? 'Events' : 'Login'}
          screenOptions={({ route }) => ({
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
            options={{ headerShown: true, title: 'Детали события' }}
          />

          <Stack.Screen name="Map" component={MapScreen} options={{ headerShown: true, title: 'Карта' }} />

          <Stack.Screen
            name="Announcements"
            component={AnnouncementsScreen}
            options={{ headerShown: false }}
          />

          <Stack.Screen name="Profile" component={ProfileScreen} options={{ headerShown: false }} />

          <Stack.Screen name="Favorites" component={FavoritesScreen} options={{ headerShown: false }} />

          <Stack.Screen name="Chat" component={ChatScreen} options={{ headerShown: false }} />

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
            name="MyRating"
            component={MyRatingScreen}
            options={{ headerShown: true, title: 'Мой рейтинг' }}
          />

          <Stack.Screen
            name="CreatorEvents"
            component={CreatorEventsScreen}
            options={{ headerShown: true, title: 'Мероприятия организатора' }}
          />

          <Stack.Screen
            name="MyEventDetail"
            component={MyEventDetailScreen}
            options={{ headerShown: true, title: 'Моё событие' }}
          />

          <Stack.Screen
            name="CreateEvent"
            component={CreateEventScreen}
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="Applications"
            component={ApplicationsScreen}
            options={{ headerShown: true, title: 'Заявки' }}
          />
        </Stack.Navigator>

        {routeName && !HIDE_TAB_BAR_ROUTES.includes(routeName as keyof RootStackParamList) && (
          <BottomTabBar
            currentRoute={
              (TAB_ROUTES.includes(routeName as keyof RootStackParamList)
                ? (routeName as keyof RootStackParamList)
                : ROUTE_TO_TAB[routeName as keyof RootStackParamList]) ?? 'Events'
            }
          />
        )}
      </NavigationContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eaf3ff',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  tabBarContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    zIndex: 100,
    elevation: 20,
    backgroundColor: 'transparent',
    paddingHorizontal: 18,
    paddingTop: 0,
    paddingBottom: 0,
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
    zIndex: 1,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    overflow: 'hidden',
  },
  tabRollingIndicator: {
    position: 'absolute',
    left: 8,
    top: 6,
    bottom: 6,
    borderRadius: 27,
    backgroundColor: 'rgba(96, 197, 255, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    shadowColor: '#66c7ff',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    zIndex: 0,
  },

  iconContainer: {
    position: 'relative',
    zIndex: 1,
  },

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
