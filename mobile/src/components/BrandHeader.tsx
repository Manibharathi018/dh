import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "../store/useAuthStore";
import { mobileApi } from "../api/services";
import { COLORS } from "../theme";

interface BrandHeaderProps {
  subtitle?: string;
}

export function BrandHeader({ subtitle = "ADMIN PANEL" }: BrandHeaderProps) {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuthStore();

  const handleLogout = async () => {
    try {
      await mobileApi.logout();
    } catch {
      // Ignore network failure during logout
    }
    await logout();
  };

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.row}>
        <View style={styles.brandLeft}>
          <Image
            source={require("../../assets/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.brandTitle}>DHANYA</Text>
            <Text style={styles.brandSubtitle}>FACTORY OUTLET</Text>
          </View>
        </View>

        <View style={styles.rightSection}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{subtitle}</Text>
          </View>
          {user && (
            <TouchableOpacity
              onPress={handleLogout}
              style={styles.logoutBtn}
              accessibilityLabel="Sign out"
            >
              <Ionicons name="log-out-outline" size={18} color={COLORS.ink} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 40,
    height: 40,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 3.5,
    color: COLORS.ink,
  },
  brandSubtitle: {
    fontSize: 9,
    fontWeight: "600",
    letterSpacing: 2.6,
    color: COLORS.muted,
    marginTop: 2,
  },
  rightSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    backgroundColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    color: COLORS.surface,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  logoutBtn: {
    padding: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
});
