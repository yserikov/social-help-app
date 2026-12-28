import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import Ionicons from '@expo/vector-icons/Ionicons';
import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Entypo from '@expo/vector-icons/Entypo';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import SimpleLineIcons from '@expo/vector-icons/SimpleLineIcons';
import Octicons from '@expo/vector-icons/Octicons';
import Foundation from '@expo/vector-icons/Foundation';
import EvilIcons from '@expo/vector-icons/EvilIcons';

type IconType =
  | typeof AntDesign
  | typeof FontAwesome
  | typeof FontAwesome5
  | typeof Ionicons
  | typeof Feather
  | typeof MaterialCommunityIcons
  | typeof MaterialIcons
  | typeof Entypo
  | typeof SimpleLineIcons
  | typeof Octicons
  | typeof Foundation
  | typeof EvilIcons;

/** @expo/vector-icons — работает в Expo Go без линковки шрифтов. */
export const Icons = {
  MaterialCommunityIcons,
  MaterialIcons,
  Ionicons,
  Feather,
  FontAwesome,
  FontAwesome5,
  AntDesign,
  Entypo,
  SimpleLineIcons,
  Octicons,
  Foundation,
  EvilIcons,
};

export interface IconProps {
  type: IconType;
  name: string;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

const Icon = ({ type, name, color, size = 24, style }: IconProps) => {
  const Tag = type;
  return <>{type && name ? <Tag name={name as never} size={size} color={color} style={style} /> : null}</>;
};

export default Icon;
