import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../api/client";
import { mobileApi } from "../api/services";
import { BrandHeader } from "../components/BrandHeader";
import { useAuthStore } from "../store/useAuthStore";
import { COLORS } from "../theme";
import { UserDTO } from "../types";

type SubTab = "MEDIA" | "USERS" | "SETTINGS";
type MediaKind = "banner" | "review" | "experience";

export function MoreScreen() {
  const queryClient = useQueryClient();
  const { apiUrl, setApiUrl, user: currentUser, logout } = useAuthStore();

  const [tab, setTab] = useState<SubTab>("MEDIA");
  const [mediaKind, setMediaKind] = useState<MediaKind>("banner");
  const [serverInput, setServerInput] = useState(apiUrl);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);

  const bannersQuery = useQuery({
    queryKey: ["mobile-banners"],
    queryFn: mobileApi.getBanners,
  });
  const reviewsQuery = useQuery({
    queryKey: ["mobile-reviews"],
    queryFn: mobileApi.getReviewVideos,
  });
  const expQuery = useQuery({
    queryKey: ["mobile-experience"],
    queryFn: mobileApi.getExperienceCollection,
  });
  const usersQuery = useQuery({
    queryKey: ["mobile-users"],
    queryFn: mobileApi.getAllUsers,
    enabled: tab === "USERS",
  });

  const uploadMediaMutation = useMutation({
    mutationFn: async () => {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) throw new Error("Media library permission is required.");

      const isBanner = mediaKind === "banner";
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: isBanner ? ["images"] : ["videos"],
        quality: 0.85,
      });
      if (result.canceled || !result.assets[0]) return null;

      const asset = result.assets[0];
      const url = await mobileApi.uploadPickedMediaToCloudinary(
        { uri: asset.uri, fileName: asset.fileName, mimeType: asset.mimeType },
        isBanner ? "dhanya/banners" : "dhanya/videos",
        isBanner ? "image" : "video"
      );

      if (mediaKind === "banner") return mobileApi.addBanner(url);
      if (mediaKind === "review") return mobileApi.addReviewVideo(url);
      return mobileApi.addExperienceCollection(url);
    },
    onSuccess: (res) => {
      if (!res) return;
      queryClient.invalidateQueries({ queryKey: ["mobile-banners"] });
      queryClient.invalidateQueries({ queryKey: ["mobile-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["mobile-experience"] });
      Alert.alert("Uploaded", "Media uploaded to Cloudinary and saved to Supabase.");
    },
    onError: (err) => Alert.alert("Upload Failed", extractApiError(err)),
  });

  const deleteMediaMutation = useMutation({
    mutationFn: mobileApi.deleteMedia,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mobile-banners"] });
      queryClient.invalidateQueries({ queryKey: ["mobile-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["mobile-experience"] });
    },
    onError: (err) => Alert.alert("Delete Failed", extractApiError(err)),
  });

  const userActionMutation = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mobile-users"] }),
    onError: (err) => Alert.alert("User Action Failed", extractApiError(err)),
  });

  const handleTestHealth = async () => {
    await setApiUrl(serverInput);
    try {
      const res = await mobileApi.getHealth();
      setHealthStatus(`OK (${res.runtime || "backend"})`);
    } catch (err) {
      setHealthStatus(`Error: ${extractApiError(err)}`);
    }
  };

  return (
    <View style={styles.root}>
      <BrandHeader subtitle={tab} />

      <View style={styles.subTabs}>
        {(["MEDIA", "USERS", "SETTINGS"] as SubTab[]).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.subTab, tab === t && styles.subTabActive]}
          >
            <Text style={[styles.subTabText, tab === t && styles.subTabTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === "MEDIA" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>UPLOAD TO CLOUDINARY + SUPABASE</Text>
            <View style={styles.kindRow}>
              {(["banner", "review", "experience"] as MediaKind[]).map((k) => (
                <TouchableOpacity
                  key={k}
                  onPress={() => setMediaKind(k)}
                  style={[styles.pill, mediaKind === k && styles.pillActive]}
                >
                  <Text style={[styles.pillText, mediaKind === k && styles.pillTextActive]}>
                    {k.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              onPress={() => uploadMediaMutation.mutate()}
              disabled={uploadMediaMutation.isPending}
              style={styles.primaryBtn}
            >
              {uploadMediaMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  PICK & UPLOAD {mediaKind === "banner" ? "BANNER IMAGE" : "VIDEO"}
                </Text>
              )}
            </TouchableOpacity>

            <Text style={styles.listHeading}>
              BANNERS ({bannersQuery.data?.length || 0})
            </Text>
            {(bannersQuery.data || []).map((b) => (
              <View key={b.id} style={styles.mediaRow}>
                <Image source={{ uri: b.address }} style={styles.bannerThumb} />
                <Text style={styles.mediaUrl} numberOfLines={2}>
                  {b.address}
                </Text>
                <TouchableOpacity onPress={() => deleteMediaMutation.mutate(b.id)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            ))}

            <Text style={styles.listHeading}>
              REVIEW VIDEOS ({reviewsQuery.data?.length || 0})
            </Text>
            {(reviewsQuery.data || []).map((v) => (
              <View key={v.id} style={styles.mediaRow}>
                <Ionicons name="videocam-outline" size={22} color={COLORS.ink} />
                <Text style={styles.mediaUrl} numberOfLines={2}>
                  {v.address}
                </Text>
                <TouchableOpacity onPress={() => deleteMediaMutation.mutate(v.id)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            ))}

            <Text style={styles.listHeading}>
              EXPERIENCE COLLECTION ({expQuery.data?.length || 0})
            </Text>
            {(expQuery.data || []).map((v) => (
              <View key={v.id} style={styles.mediaRow}>
                <Ionicons name="film-outline" size={22} color={COLORS.ink} />
                <Text style={styles.mediaUrl} numberOfLines={2}>
                  {v.address}
                </Text>
                <TouchableOpacity onPress={() => deleteMediaMutation.mutate(v.id)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {tab === "USERS" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              REGISTERED USERS ({usersQuery.data?.length || 0})
            </Text>
            {usersQuery.isLoading ? (
              <ActivityIndicator color={COLORS.ink} />
            ) : (
              (usersQuery.data || []).map((u: UserDTO) => (
                <View key={u.id} style={styles.userCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.userName}>
                      #{u.id} · {u.name || "Unnamed"} ({u.role})
                    </Text>
                    <Text style={styles.userSub}>
                      {u.userName} {u.phoneNumber ? `· ${u.phoneNumber}` : ""}
                    </Text>
                  </View>
                  <View style={styles.userActions}>
                    <TouchableOpacity
                      onPress={() => {
                        const nextRole = u.role === "ADMIN" ? "USER" : "ADMIN";
                        userActionMutation.mutate(() =>
                          mobileApi.updateUserRole(u.id, nextRole)
                        );
                      }}
                      style={styles.smallBtn}
                    >
                      <Text style={styles.smallBtnText}>
                        {u.role === "ADMIN" ? "SET USER" : "MAKE ADMIN"}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        Alert.alert("Delete User", `Delete ${u.userName}?`, [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Delete",
                            style: "destructive",
                            onPress: () =>
                              userActionMutation.mutate(() => mobileApi.deleteUser(u.id)),
                          },
                        ])
                      }
                      style={[styles.smallBtn, { borderColor: "#FECACA", backgroundColor: COLORS.dangerBg }]}
                    >
                      <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "SETTINGS" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ADMIN SESSION</Text>
            <Text style={styles.userName}>{currentUser?.name || "Admin"}</Text>
            <Text style={styles.userSub}>{currentUser?.userName}</Text>

            <Text style={[styles.sectionTitle, { marginTop: 20 }]}>BACKEND API URL</Text>
            <TextInput
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            {healthStatus && <Text style={styles.health}>{healthStatus}</Text>}
            <TouchableOpacity onPress={handleTestHealth} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>SAVE URL & TEST /API/HEALTH</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={async () => {
                try {
                  await mobileApi.logout();
                } catch {
                  // ignore
                }
                await logout();
              }}
              style={[styles.primaryBtn, { backgroundColor: COLORS.crimson, marginTop: 16 }]}
            >
              <Text style={styles.primaryBtnText}>SIGN OUT</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  subTabs: { flexDirection: "row", backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  subTab: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  subTabActive: { borderBottomColor: COLORS.black },
  subTabText: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: COLORS.muted },
  subTabTextActive: { color: COLORS.ink },
  scroll: { padding: 14, paddingBottom: 32 },
  section: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, padding: 14 },
  sectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1.4, marginBottom: 10 },
  kindRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  pill: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 6 },
  pillActive: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  pillText: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  pillTextActive: { color: "#FFFFFF" },
  primaryBtn: { backgroundColor: COLORS.black, height: 44, alignItems: "center", justifyContent: "center" },
  primaryBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  listHeading: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: COLORS.muted, marginTop: 18, marginBottom: 8 },
  mediaRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  bannerThumb: { width: 64, height: 36, backgroundColor: COLORS.surfaceMuted },
  mediaUrl: { flex: 1, fontSize: 11, color: COLORS.muted },
  userCard: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#F3F4F6", gap: 8 },
  userName: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  userSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  userActions: { flexDirection: "row", gap: 8 },
  smallBtn: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 5 },
  smallBtnText: { fontSize: 10, fontWeight: "700" },
  input: { borderWidth: 1, borderColor: "#D1D5DB", height: 42, paddingHorizontal: 10, fontSize: 13, marginBottom: 10 },
  health: { fontSize: 12, color: COLORS.emerald, marginBottom: 10 },
});
