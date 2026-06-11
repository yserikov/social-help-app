import { useSafeAreaInsets } from 'react-native-safe-area-context';



/** Отступы кастомного таб-бара (App.tsx). */

export const TAB_BAR_BOTTOM = 12;

export const TAB_BAR_HEIGHT = 66;

export const TAB_BAR_TOTAL = TAB_BAR_BOTTOM + TAB_BAR_HEIGHT;



/** Зазор между таб-баром и плавающей кнопкой «Создать событие». */

export const FLOATING_BTN_GAP = 36;



/** Зазор между таб-баром и строкой ввода в чате. */

export const CHAT_COMPOSER_GAP = 16;



/** Высота от нижнего края экрана до верхнего края таб-бара (включая safe area). */

export function tabBarOccupiedHeight(safeBottom = 0) {

  return TAB_BAR_TOTAL + safeBottom;

}



export function floatingActionBottom(safeBottom = 0) {

  return tabBarOccupiedHeight(safeBottom) + FLOATING_BTN_GAP;

}



export function composerMarginAboveTabBar(safeBottom = 0) {

  return tabBarOccupiedHeight(safeBottom) + CHAT_COMPOSER_GAP;

}



export function listPaddingAboveTabBar(safeBottom = 0) {

  return tabBarOccupiedHeight(safeBottom) + 24;

}



export function useTabBarLayout() {

  const { bottom: safeBottom } = useSafeAreaInsets();

  const tabBarClearance = tabBarOccupiedHeight(safeBottom);

  return {

    safeBottom,

    tabBarClearance,

    fabBottom: floatingActionBottom(safeBottom),

    composerBottom: composerMarginAboveTabBar(safeBottom),

    listPadAboveTabBar: listPaddingAboveTabBar(safeBottom),

  };

}


