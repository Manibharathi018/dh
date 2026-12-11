import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../api/client";
import { mobileApi, PickedMediaFile } from "../api/services";
import { BrandHeader } from "../components/BrandHeader";
import { COLORS } from "../theme";
import { CategoryDTO } from "../types";
import {
  pickMediaFromLibrary,
  recoverPendingPickedMedia,
} from "../utils/mediaPicker";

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
  const [pickingImage, setPickingImage] = useState(false);

  useEffect(() => {
    recoverPendingPickedMedia().then((recovered) => {
      if (recovered[0]) {
        setPickedFile(recovered[0]);
        setModalOpen(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setModalOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [modalOpen]);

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
    if (pickingImage) return;
    setPickingImage(true);
    try {
      const files = await pickMediaFromLibrary({ kind: "image", multiple: false });
      if (files[0]) {
        setPickedFile(files[0]);
      }
    } catch (err) {
      Alert.alert("Image Picker Error", extractApiError(err, "Could not select image."));
    } finally {
      setPickingImage(false);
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

  if (modalOpen) {
    return (
      <View style={styles.root}>
        <BrandHeader subtitle={editing ? "EDIT CATEGORY" : "NEW CATEGORY"} />
        <View style={styles.modalHeader}>
          <TouchableOpacity
            onPress={() => setModalOpen(false)}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.ink} />
            <Text style={styles.backBtnText}>BACK</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle} numberOfLines={1}>
            {editing ? "EDIT CATEGORY" : parentId ? "SUBCATEGORY" : "NEW CATEGORY"}
          </Text>
          <TouchableOpacity
            onPress={() => setModalOpen(false)}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={22} color={COLORS.ink} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
          <Text style={styles.fieldLabel}>NAME *</Text>
          <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="e.g. Men, Shirts" />

          <Text style={styles.fieldLabel}>DESCRIPTION</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            style={[styles.input, { height: 76, paddingTop: 10 }]}
          />

          <TouchableOpacity
            onPress={pickImage}
            disabled={pickingImage}
            style={styles.pickBtn}
          >
            {pickingImage ? (
              <ActivityIndicator size="small" color={COLORS.ink} />
            ) : (
              <Ionicons name="image-outline" size={18} color={COLORS.ink} />
            )}
            <Text style={styles.pickBtnText}>
              {pickingImage
                ? "OPENING GALLERY..."
                : pickedFile || existingImg
                ? "CHANGE CATEGORY IMAGE"
                : "SELECT CATEGORY IMAGE"}
            </Text>
          </TouchableOpacity>

          {pickedFile && (
            <Text style={styles.selectedHint}>
              New image selected — ready to upload
            </Text>
          )}

          {(pickedFile?.uri || existingImg) ? (
            <Image
              key={pickedFile?.uri || existingImg}
              source={{ uri: pickedFile?.uri || existingImg }}
              style={styles.preview}
              resizeMode="cover"
            />
          ) : null}

          <View style={styles.footerActions}>
            <TouchableOpacity
              onPress={() => setModalOpen(false)}
              disabled={saveMutation.isPending}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelBtnText}>CANCEL</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              style={[styles.saveBtn, { flex: 1, marginTop: 0 }]}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>SAVE</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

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
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingRight: 8 },
  backBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: COLORS.ink },
  closeBtn: { padding: 4 },
  modalTitle: { fontSize: 13, fontWeight: "700", letterSpacing: 1.4, color: COLORS.ink },
  footerActions: { flexDirection: "row", gap: 10, marginTop: 20 },
  cancelBtn: { borderWidth: 1, borderColor: COLORS.border, height: 46, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface },
  cancelBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2, color: COLORS.ink },
  modalBody: { padding: 16 },
  fieldLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1.2, color: COLORS.muted, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderColor: "#D1D5DB", height: 42, paddingHorizontal: 10, fontSize: 14 },
  pickBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.ink, padding: 14, marginTop: 14 },
  pickBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  pickerAltRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  pickerAltBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderColor: COLORS.border, paddingVertical: 10, backgroundColor: COLORS.surface },
  pickerAltText: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: COLORS.ink },
  selectedHint: { fontSize: 11, color: COLORS.emerald, fontWeight: "600", marginTop: 8 },
  preview: { width: "100%", height: 180, marginTop: 12, backgroundColor: COLORS.surfaceMuted, borderWidth: 1, borderColor: COLORS.border },
  saveBtn: { backgroundColor: COLORS.black, height: 46, alignItems: "center", justifyContent: "center", marginTop: 20 },
  saveBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 },
});
