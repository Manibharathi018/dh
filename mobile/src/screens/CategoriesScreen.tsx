import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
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
import { mobileApi, PickedMediaFile } from "../api/services";
import { BrandHeader } from "../components/BrandHeader";
import { COLORS } from "../theme";
import { CategoryDTO } from "../types";

export function CategoriesScreen() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [parentId, setParentId] = useState<number | null>(null);
  const [existingImg, setExistingImg] = useState("");
  const [pickedFile, setPickedFile] = useState<PickedMediaFile | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["mobile-categories", activeOnly],
    queryFn: () => (activeOnly ? mobileApi.getActiveCategories() : mobileApi.getAllCategories()),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["mobile-categories"] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Category name is required.");
      let url = existingImg;
      if (pickedFile) {
        url = await mobileApi.uploadPickedMediaToCloudinary(
          pickedFile,
          "dhanya/categories",
          "image"
        );
      }
      const payload: CategoryDTO = {
        name: name.trim(),
        description: description.trim() || "Collection category",
        imageUrl: url.trim(),
        address: url.trim(),
        active: editing ? editing.active : true,
        ...(parentId ? { parentId } : {}),
      };
      if (editing?.id) {
        return mobileApi.updateCategory(editing.id, payload);
      }
      return mobileApi.createCategory(payload);
    },
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      Alert.alert("Saved", editing ? "Category updated." : "Category created.");
    },
    onError: (err) => Alert.alert("Error", extractApiError(err)),
  });

  const actionMutation = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: invalidate,
    onError: (err) => Alert.alert("Action Failed", extractApiError(err)),
  });

  const openModal = (cat?: CategoryDTO, defaultParent?: number | null) => {
    setEditing(cat ?? null);
    setName(cat?.name || "");
    setDescription(cat?.description || "");
    setParentId(cat ? cat.parentId ?? null : defaultParent ?? null);
    const img = cat?.imageUrl || cat?.address || "";
    setExistingImg(img);
    setPickedFile(null);
    setModalOpen(true);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission required", "Allow photo library access.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setPickedFile({ uri: a.uri, fileName: a.fileName, mimeType: a.mimeType });
    }
  };

  const inspectCategoryCount = async (cat: CategoryDTO) => {
    if (!cat.id) return;
    try {
      const [detail, prodCount] = await Promise.all([
        mobileApi.getCategoryById(cat.id),
        mobileApi.getProductsCountInCategory(cat.id),
      ]);
      Alert.alert(
        detail.name,
        `Slug: /${detail.slug || ""}\nActive: ${detail.active}\nProducts in category: ${prodCount}`
      );
    } catch (err) {
      Alert.alert("Error", extractApiError(err));
    }
  };

  const allCats = categoriesQuery.data || [];
  const q = search.trim().toLowerCase();
  const parents = allCats.filter(
    (c) =>
      !c.parentId &&
      (!q ||
        c.name.toLowerCase().includes(q) ||
        allCats.some((sub) => sub.parentId === c.id && sub.name.toLowerCase().includes(q)))
  );

  return (
    <View style={styles.root}>
      <BrandHeader subtitle="CATEGORIES" />
      <View style={styles.toolbar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search categories..."
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
        </View>
        <TouchableOpacity
          onPress={() => setActiveOnly((v) => !v)}
          style={[styles.toggleBtn, activeOnly && styles.toggleBtnActive]}
        >
          <Text style={[styles.toggleBtnText, activeOnly && { color: "#FFF" }]}>
            {activeOnly ? "ACTIVE" : "ALL"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => openModal(undefined, null)} style={styles.addBtn}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={parents}
        keyExtractor={(item, idx) => String(item.id ?? idx)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={categoriesQuery.isRefetching}
            onRefresh={() => categoriesQuery.refetch()}
          />
        }
        ListEmptyComponent={
          categoriesQuery.isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.ink} />
          ) : (
            <Text style={styles.emptyText}>No categories found.</Text>
          )
        }
        renderItem={({ item: parent }) => {
          const subs = allCats.filter((c) => c.parentId === parent.id);
          const thumb = parent.imageUrl || parent.address;
          return (
            <View style={styles.parentCard}>
              <View style={styles.parentRow}>
                <TouchableOpacity
                  onPress={() => inspectCategoryCount(parent)}
                  style={styles.parentLeft}
                >
                  {thumb ? (
                    <Image source={{ uri: thumb }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <Text style={styles.thumbFallbackText}>DFO</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.catName}>{parent.name}</Text>
                    <Text style={styles.catSlug}>
                      /{parent.slug} · {parent.active ? "Active" : "Inactive"}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.iconActions}>
                  <TouchableOpacity
                    onPress={() => openModal(undefined, parent.id ?? null)}
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>+SUB</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      parent.id &&
                      actionMutation.mutate(() =>
                        parent.active
                          ? mobileApi.deactivateCategory(parent.id!)
                          : mobileApi.activateCategory(parent.id!)
                      )
                    }
                    style={styles.smallBtn}
                  >
                    <Text style={styles.smallBtnText}>{parent.active ? "OFF" : "ON"}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => openModal(parent)} style={styles.smallBtn}>
                    <Text style={styles.smallBtnText}>EDIT</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      if (!parent.id) return;
                      Alert.alert("Delete Category", `Delete "${parent.name}"?`, [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Delete",
                          style: "destructive",
                          onPress: () =>
                            actionMutation.mutate(() => mobileApi.deleteCategory(parent.id!)),
                        },
                      ]);
                    }}
                    style={[styles.smallBtn, styles.delBtn]}
                  >
                    <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              </View>

              {subs.map((sub) => (
                <View key={sub.id} style={styles.subRow}>
                  <TouchableOpacity
                    onPress={() => inspectCategoryCount(sub)}
                    style={{ flex: 1 }}
                  >
                    <Text style={styles.subName}>└── {sub.name}</Text>
                    <Text style={styles.catSlug}>
                      /{sub.slug} · {sub.active ? "Active" : "Inactive"}
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.iconActions}>
                    <TouchableOpacity onPress={() => openModal(sub)} style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>EDIT</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        sub.id &&
                        actionMutation.mutate(() => mobileApi.deleteCategory(sub.id!))
                      }
                      style={[styles.smallBtn, styles.delBtn]}
                    >
                      <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          );
        }}
      />

      <Modal visible={modalOpen} animationType="slide">
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editing ? "EDIT CATEGORY" : parentId ? "CREATE SUBCATEGORY" : "CREATE CATEGORY"}
            </Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <Ionicons name="close" size={24} color={COLORS.ink} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <Text style={styles.fieldLabel}>NAME *</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="e.g. Men, Shirts" />

            <Text style={styles.fieldLabel}>DESCRIPTION</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              multiline
              style={[styles.input, { height: 76, paddingTop: 10 }]}
            />

            <TouchableOpacity onPress={pickImage} style={styles.pickBtn}>
              <Ionicons name="image-outline" size={18} color={COLORS.ink} />
              <Text style={styles.pickBtnText}>
                {pickedFile || existingImg ? "CHANGE CATEGORY IMAGE" : "SELECT CATEGORY IMAGE"}
              </Text>
            </TouchableOpacity>

            {(pickedFile?.uri || existingImg) ? (
              <Image
                source={{ uri: pickedFile?.uri || existingImg }}
                style={styles.preview}
                resizeMode="cover"
              />
            ) : null}

            <TouchableOpacity
              onPress={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              style={styles.saveBtn}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>SAVE</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  toolbar: { flexDirection: "row", padding: 12, gap: 8, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  searchWrap: { flex: 1, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, height: 42, gap: 6, backgroundColor: COLORS.bg },
  searchInput: { flex: 1, fontSize: 13 },
  toggleBtn: { borderWidth: 1, borderColor: COLORS.border, height: 42, paddingHorizontal: 12, justifyContent: "center" },
  toggleBtnActive: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  toggleBtnText: { fontSize: 10, fontWeight: "700" },
  addBtn: { backgroundColor: COLORS.black, width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  listContent: { padding: 12, gap: 12, paddingBottom: 32 },
  emptyText: { textAlign: "center", color: COLORS.muted, marginTop: 40 },
  parentCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  parentRow: { padding: 12, backgroundColor: "#FAFAFA" },
  parentLeft: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  thumb: { width: 44, height: 44 },
  thumbFallback: { width: 44, height: 44, backgroundColor: COLORS.surfaceMuted, alignItems: "center", justifyContent: "center" },
  thumbFallbackText: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  catName: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  catSlug: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  iconActions: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  smallBtn: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: COLORS.surface },
  smallBtnText: { fontSize: 10, fontWeight: "700" },
  delBtn: { borderColor: "#FECACA", backgroundColor: COLORS.dangerBg },
  subRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  subName: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  modalRoot: { flex: 1, backgroundColor: COLORS.surface, paddingTop: 44 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalTitle: { fontSize: 14, fontWeight: "700", letterSpacing: 1.5 },
  modalBody: { padding: 16 },
  fieldLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1.2, color: COLORS.muted, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderColor: "#D1D5DB", height: 42, paddingHorizontal: 10, fontSize: 14 },
  pickBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.ink, padding: 14, marginTop: 14 },
  pickBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  preview: { width: "100%", height: 180, marginTop: 12 },
  saveBtn: { backgroundColor: COLORS.black, height: 46, alignItems: "center", justifyContent: "center", marginTop: 20 },
  saveBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 },
});
