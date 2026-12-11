import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { extractApiError } from "../api/client";
import { mobileApi } from "../api/services";
import { useAuthStore } from "../store/useAuthStore";
import { COLORS } from "../theme";

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { apiUrl, setApiUrl, login } = useAuthStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverInput, setServerInput] = useState(apiUrl);
  const [healthResult, setHealthResult] = useState<string | null>(null);

  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter your email/phone and password.");
      return;
    }

    setLoading(true);
    try {
      const user = await mobileApi.login(email.trim(), password);
      if (String(user.role).toUpperCase() !== "ADMIN") {
        setError("Access denied: this app is restricted to ADMIN accounts.");
        return;
      }
      const token = user.token || "";
      if (!token) {
        setError("Server did not return an authentication token.");
        return;
      }
      await login(user, token);
    } catch (err) {
      setError(extractApiError(err, "Invalid credentials. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveServerUrl = async () => {
    await setApiUrl(serverInput);
    setHealthResult(null);
    try {
      const h = await mobileApi.getHealth();
      setHealthResult(`Connected (${h.status})`);
    } catch (err) {
      setHealthResult(`Failed: ${extractApiError(err)}`);
    }
  };

  const handleSendResetOtp = async () => {
    if (!forgotEmail.trim()) {
      Alert.alert("Email required", "Enter your admin email address.");
      return;
    }
    setResetLoading(true);
    try {
      await mobileApi.forgotPassword(forgotEmail.trim());
      setOtpSent(true);
      Alert.alert("OTP Sent", "Check your email for the password reset OTP.");
    } catch (err) {
      Alert.alert("Error", extractApiError(err));
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!otp.trim() || newPassword.length < 6 || newPassword !== confirmPassword) {
      Alert.alert("Invalid Input", "Enter the OTP and matching passwords (min 6 chars).");
      return;
    }
    setResetLoading(true);
    try {
      await mobileApi.resetPassword(newPassword, confirmPassword, otp.trim());
      Alert.alert("Success", "Password updated. You can sign in now.");
      setForgotModalOpen(false);
      setOtpSent(false);
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      Alert.alert("Error", extractApiError(err));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.logoWrap}>
            <Image
              source={require("../../assets/logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandTitle}>DHANYA</Text>
            <Text style={styles.brandSub}>FACTORY OUTLET · ADMIN</Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.heading}>Admin Sign In</Text>
          <Text style={styles.caption}>
            Manage products, categories, orders, media, and users.
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>EMAIL OR PHONE</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="dhanyafactoryoutlet@gmail.com"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>PASSWORD</Text>
              <TouchableOpacity onPress={() => setForgotModalOpen(true)}>
                <Text style={styles.linkText}>FORGOT?</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter password"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
            />
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            onPress={handleLogin}
            disabled={loading}
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>SIGN IN TO ADMIN</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setServerInput(apiUrl);
              setHealthResult(null);
              setServerModalOpen(true);
            }}
            style={styles.serverLink}
          >
            <Text style={styles.serverLinkText}>API Server: {apiUrl}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* API Server Modal */}
      <Modal visible={serverModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>BACKEND API URL</Text>
            <TextInput
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="https://www.dfoclothing.com/api"
              style={styles.modalInput}
            />
            {healthResult && <Text style={styles.healthText}>{healthResult}</Text>}
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setServerModalOpen(false)}
                style={styles.outlineBtn}
              >
                <Text style={styles.outlineBtnText}>CLOSE</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSaveServerUrl} style={styles.smallPrimaryBtn}>
                <Text style={styles.smallPrimaryBtnText}>SAVE & TEST</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Forgot Password Modal */}
      <Modal visible={forgotModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>RESET ADMIN PASSWORD</Text>
            <TextInput
              value={forgotEmail}
              onChangeText={setForgotEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Admin email"
              style={styles.modalInput}
            />
            {otpSent && (
              <>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  placeholder="6-digit OTP"
                  style={styles.modalInput}
                />
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  placeholder="New password"
                  style={styles.modalInput}
                />
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  placeholder="Confirm new password"
                  style={styles.modalInput}
                />
              </>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setForgotModalOpen(false)}
                style={styles.outlineBtn}
              >
                <Text style={styles.outlineBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={otpSent ? handleResetPassword : handleSendResetOtp}
                disabled={resetLoading}
                style={styles.smallPrimaryBtn}
              >
                <Text style={styles.smallPrimaryBtnText}>
                  {resetLoading ? "WAIT..." : otpSent ? "RESET PASSWORD" : "SEND OTP"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F8F7F5" },
  container: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
  },
  logoWrap: { alignItems: "center" },
  logo: { width: 72, height: 72, marginBottom: 10 },
  brandTitle: { fontSize: 22, fontWeight: "700", letterSpacing: 5, color: COLORS.ink },
  brandSub: { fontSize: 10, fontWeight: "600", letterSpacing: 2.5, color: COLORS.muted, marginTop: 4 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 18 },
  heading: { fontSize: 20, fontWeight: "600", color: COLORS.ink, textAlign: "center" },
  caption: { fontSize: 12, color: COLORS.muted, textAlign: "center", marginTop: 4, marginBottom: 20 },
  field: { marginBottom: 16 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 10, fontWeight: "700", letterSpacing: 1.5, color: COLORS.muted, marginBottom: 6 },
  linkText: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: COLORS.ink },
  input: {
    height: 46,
    borderBottomWidth: 1,
    borderBottomColor: "#D1D5DB",
    fontSize: 14,
    color: COLORS.ink,
    paddingHorizontal: 2,
  },
  errorBox: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 10,
    marginBottom: 14,
  },
  errorText: { fontSize: 12, color: COLORS.danger },
  primaryBtn: {
    backgroundColor: COLORS.black,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", letterSpacing: 1.8 },
  serverLink: { marginTop: 16, alignItems: "center" },
  serverLinkText: { fontSize: 11, color: COLORS.muted, textDecorationLine: "underline" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.ink,
    padding: 20,
  },
  modalTitle: { fontSize: 14, fontWeight: "700", letterSpacing: 1.5, marginBottom: 12 },
  modalInput: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    height: 44,
    paddingHorizontal: 12,
    marginBottom: 10,
    fontSize: 13,
  },
  healthText: { fontSize: 12, color: COLORS.emerald, marginBottom: 10 },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 8 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 40,
    justifyContent: "center",
  },
  outlineBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  smallPrimaryBtn: {
    backgroundColor: COLORS.black,
    paddingHorizontal: 16,
    height: 40,
    justifyContent: "center",
  },
  smallPrimaryBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
});
