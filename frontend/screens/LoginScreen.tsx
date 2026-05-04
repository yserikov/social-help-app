import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import { loginUser } from "../api/api";
import LiquidGlass, { liquidGlassWebBlur } from "../components/LiquidGlass";
import { useAppTheme } from "../theme/AppThemeContext";
import type { ThemeColors } from "../theme/palettes";

type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Events: undefined;
};

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { colors, themeId } = useAppTheme();
  const styles = useMemo(() => createLoginStyles(colors), [themeId]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Ошибка", "Пожалуйста, введите email и пароль.");
      return;
    }

    try {
      setLoading(true);
      await loginUser(email, password);
      navigation.navigate("Events");
    } catch (error: any) {
      console.error("Login error:", error);
      if (error.response?.status === 400) {
        Alert.alert("Ошибка входа", "Неверный email или пароль.");
      } else {
        Alert.alert(
          "Ошибка входа",
          error.response?.data?.detail ||
            "Неверные данные или ошибка сервера."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.glow, styles.glowTop]} />
      <View style={[styles.glow, styles.glowBottom]} />
      <View style={[styles.glow, styles.glowSide]} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerOutside}>
          <Text style={styles.title}>ВХОД</Text>
          <Text style={styles.subtitle}>Войдите в свой аккаунт</Text>
        </View>

        {/* Apple liquid glass block */}
        <LiquidGlass style={styles.liquidGlass} intensity={40}>

          <TextInput
            style={[
              styles.input,
              liquidGlassWebBlur(18) as any,
              emailFocused && styles.inputFocused,
            ]}
            placeholder="Email или имя пользователя"
            placeholderTextColor="#6f8ca3"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
          />

          <TextInput
            style={[
              styles.input,
              liquidGlassWebBlur(18) as any,
              passwordFocused && styles.inputFocused,
            ]}
            placeholder="Пароль"
            placeholderTextColor="#6f8ca3"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
          />

          <TouchableOpacity activeOpacity={0.7} style={styles.forgotButton}>
            <Text style={styles.forgotText}>Забыли пароль?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.loginButton,
              loading && styles.loginButtonDisabled,
            ]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginButtonText}>Войти</Text>
            )}
          </TouchableOpacity>

          <View style={styles.registerContainer}>
            <Text style={styles.registerText}>Нет аккаунта? </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate("Register")}
              activeOpacity={0.7}
            >
              <Text style={styles.registerLink}>Зарегистрируйтесь</Text>
            </TouchableOpacity>
          </View>
        </LiquidGlass>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Продолжая, вы соглашаетесь с условиями{"\n"}
            использования и политикой конфиденциальности
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createLoginStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  glow: {
    position: "absolute",
    borderRadius: 200,
    opacity: 0.55,
  },
  glowTop: {
    top: -120,
    left: -100,
    width: 320,
    height: 320,
    backgroundColor: colors.blobBlue,
  },
  glowBottom: {
    right: -110,
    bottom: -120,
    width: 360,
    height: 360,
    backgroundColor: colors.blobPink,
  },
  glowSide: {
    left: -80,
    bottom: 120,
    width: 220,
    height: 220,
    backgroundColor: colors.blobPeach,
    opacity: 0.5,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingTop: 40,
    paddingBottom: 40,
  },

  headerOutside: {
    alignItems: "flex-start",
    paddingHorizontal: 6,
    marginTop: 8,
    marginBottom: 22,
  },
  title: {
    fontSize: 36,
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: 1.6,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: "#3d6f91",
  },

  liquidGlass: {
    borderRadius: 36,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 22,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    shadowColor: "#3a8fd5",
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.18,
    shadowRadius: 38,
    elevation: 10,
    overflow: "hidden",
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.32)",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 15,
    fontSize: 17,
    color: "#082f49",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    marginBottom: 14,
    shadowColor: "#5aa9e6",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 1,
  },
  inputFocused: {
    borderColor: "#6ec6ff",
    backgroundColor: "rgba(255,255,255,0.5)",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 2,
  },

  forgotButton: {
    alignSelf: "flex-end",
    marginBottom: 14,
    paddingVertical: 4,
  },
  forgotText: {
    color: "#337ca6",
    fontSize: 14,
    fontWeight: "600",
  },

  loginButton: {
    backgroundColor: colors.accentDeep,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    shadowColor: "#168bd6",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 6,
    minHeight: 56,
  },
  loginButtonDisabled: {
    backgroundColor: "#9cc9e6",
    shadowOpacity: 0.1,
  },
  loginButtonText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
  },

  registerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
  },
  registerText: {
    fontSize: 15,
    color: "#3d6f91",
  },
  registerLink: {
    fontSize: 15,
    color: "#168bd6",
    fontWeight: "800",
  },

  footer: {
    marginTop: 28,
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    color: "#5d8199",
    textAlign: "center",
    lineHeight: 18,
  },
});
}
