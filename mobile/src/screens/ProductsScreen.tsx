import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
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
import { CategoryDTO, ProductDTO } from "../types";
import {
  pickMediaFromLibrary,
  recoverPendingPickedMedia,
} from "../utils/mediaPicker";

type CatalogMode = "ALL" | "FEATURED" | "RECENT" | "FILTERED";

const DRESS_SIZES = ["S", "M", "L", "XL", "XXL", "3XL", "4XL"] as const;
const SHOE_SIZES = ["7", "8", "9", "10", "11", "12", "13"] as const;

export function ProductsScreen() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<CatalogMode>("ALL");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("");

  // Add/Edit Product Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDTO | null>(null);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [price, setPrice] = useState("999");
  const [discount, setDiscount] = useState("0");
  const [quantity, setQuantity] = useState("10");
  const [description, setDescription] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [featured, setFeatured] = useState(false);
  const [hasDressSizes, setHasDressSizes] = useState(false);
  const [hasShoeSizes, setHasShoeSizes] = useState(false);
  const [sizeMap, setSizeMap] = useState<Record<string, string>>({});
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [pickedFiles, setPickedFiles] = useState<PickedMediaFile[]>([]);
  const [pickingImages, setPickingImages] = useState(false);

  useEffect(() => {
    recoverPendingPickedMedia().then((recovered) => {
      if (recovered.length > 0) {
        setPickedFiles((prev) => [...prev, ...recovered]);
        setEditorOpen(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!editorOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setEditorOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [editorOpen]);

  // Detail modal
  const [detailProduct, setDetailProduct] = useState<ProductDTO | null>(null);

  const productsQuery = useQuery({
    queryKey: ["mobile-products", mode, search, selectedCategoryFilter],
    queryFn: async (): Promise<ProductDTO[]> => {
      if (search.trim()) {
        const res = await mobileApi.searchProducts(search.trim(), 0, 100);
        return res.content || [];
      }
      if (selectedCategoryFilter) {
        const res = await mobileApi.getProductsByCategory(selectedCategoryFilter, 0, 100);
        return res.content || [];
      }
      if (mode === "FEATURED") {
        return mobileApi.getFeaturedProducts();
      }
      if (mode === "RECENT") {
        const res = await mobileApi.getRecentProducts(0, 50);
        return res.content || [];
      }
      if (mode === "FILTERED") {
        const res = await mobileApi.filterProducts({ active: true, inStock: true }, 0, 100);
        return res.content || [];
      }
      const res = await mobileApi.getAllProducts(0, 100);
      return res.content || [];
    },
  });

  const categoriesQuery = useQuery({
    queryKey: ["mobile-categories"],
    queryFn: mobileApi.getAllCategories,
  });

  const invalidateProducts = () => {
    queryClient.invalidateQueries({ queryKey: ["mobile-products"] });
    queryClient.invalidateQueries({ queryKey: ["admin-totals"] });
    queryClient.invalidateQueries({ queryKey: ["admin-product-stats"] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Product name is required.");
      if (!categoryName.trim()) throw new Error("Select a category.");

      let uploadedUrls: string[] = [];
      let fallbackToBackendUpload = false;

      if (pickedFiles.length > 0) {
        try {
          uploadedUrls = await Promise.all(
            pickedFiles.map((f) =>
              mobileApi.uploadPickedMediaToCloudinary(f, "dhanya/products", "image")
            )
          );
        } catch {
          // If direct signed Cloudinary upload fails, handle via backend after saving product
          fallbackToBackendUpload = true;
        }
      }

      const combinedImages = [...existingImages, ...uploadedUrls].filter(Boolean).join(",");
      const num = (k: string) => Math.max(0, parseInt(sizeMap[k] || "0", 10) || 0);

      const calcQty = hasDressSizes
        ? DRESS_SIZES.reduce((acc, s) => acc + num(s), 0)
        : hasShoeSizes
        ? SHOE_SIZES.reduce((acc, s) => acc + num(s), 0)
        : Math.max(0, parseInt(quantity || "0", 10) || 0);

      const payload: ProductDTO = {
        ...(editing?.id ? { id: editing.id } : {}),
        name: name.trim(),
        brand: brand.trim() || null,
        price: Number(price) || 0,
        discountPercentage: Number(discount) || 0,
        description: description.trim() || "Premium collection piece.",
        quantity: calcQty,
        categoryName: categoryName.trim(),
        featured,
        isActive: editing ? editing.isActive : true,
        images: combinedImages,
        hasDressSizes,
        hasShoeSizes,
        sizeSQuantity: hasDressSizes ? num("S") : 0,
        sizeMQuantity: hasDressSizes ? num("M") : 0,
        sizeLQuantity: hasDressSizes ? num("L") : 0,
        sizeXLQuantity: hasDressSizes ? num("XL") : 0,
        sizeXXLQuantity: hasDressSizes ? num("XXL") : 0,
        size3XLQuantity: hasDressSizes ? num("3XL") : 0,
        size4XLQuantity: hasDressSizes ? num("4XL") : 0,
        size7Quantity: hasShoeSizes ? num("7") : 0,
        size8Quantity: hasShoeSizes ? num("8") : 0,
        size9Quantity: hasShoeSizes ? num("9") : 0,
        size10Quantity: hasShoeSizes ? num("10") : 0,
        size11Quantity: hasShoeSizes ? num("11") : 0,
        size12Quantity: hasShoeSizes ? num("12") : 0,
        size13Quantity: hasShoeSizes ? num("13") : 0,
      };

      const saved = editing?.id
        ? await mobileApi.updateProduct(payload)
        : await mobileApi.createProduct(payload);

      if (fallbackToBackendUpload && pickedFiles.length > 0 && saved.id) {
        return mobileApi.uploadProductImagesDirectToBackend(saved.id, pickedFiles);
      }
      return saved;
    },
    onSuccess: () => {
      invalidateProducts();
      setEditorOpen(false);
      Alert.alert("Saved", editing ? "Product updated successfully." : "Product created successfully.");
    },
    onError: (err) => {
      Alert.alert("Save Failed", extractApiError(err));
    },
  });

  const quickActionMutation = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: invalidateProducts,
    onError: (err) => Alert.alert("Action Failed", extractApiError(err)),
  });

  const openAdd = () => {
    setEditing(null);
    setName("");
    setBrand("");
    setPrice("999");
    setDiscount("0");
    setQuantity("10");
    setDescription("");
    setCategoryName(categoriesQuery.data?.[0]?.name || "");
    setFeatured(false);
    setHasDressSizes(false);
    setHasShoeSizes(false);
    setSizeMap({});
    setExistingImages([]);
    setPickedFiles([]);
    setEditorOpen(true);
  };

  const openEdit = (p: ProductDTO) => {
    setEditing(p);
    setName(p.name || "");
    setBrand(p.brand || "");
    setPrice(String(p.price ?? 0));
    setDiscount(String(p.discountPercentage ?? 0));
    setQuantity(String(p.quantity ?? 0));
    setDescription(p.description || "");
    setCategoryName(p.categoryName || "");
    setFeatured(Boolean(p.featured));
    setHasDressSizes(Boolean(p.hasDressSizes));
    setHasShoeSizes(Boolean(p.hasShoeSizes));
    setSizeMap({
      S: String(p.sizeSQuantity || 0),
      M: String(p.sizeMQuantity || 0),
      L: String(p.sizeLQuantity || 0),
      XL: String(p.sizeXLQuantity || 0),
      XXL: String(p.sizeXXLQuantity || 0),
      "3XL": String(p.size3XLQuantity || 0),
      "4XL": String(p.size4XLQuantity || 0),
      "7": String(p.size7Quantity || 0),
      "8": String(p.size8Quantity || 0),
      "9": String(p.size9Quantity || 0),
      "10": String(p.size10Quantity || 0),
      "11": String(p.size11Quantity || 0),
      "12": String(p.size12Quantity || 0),
      "13": String(p.size13Quantity || 0),
    });
    setExistingImages(
      p.images ? p.images.split(",").map((s) => s.trim()).filter(Boolean) : []
    );
    setPickedFiles([]);
    setEditorOpen(true);
  };

  const pickImages = async () => {
    if (pickingImages) return;
    setPickingImages(true);
    try {
      const files = await pickMediaFromLibrary({ kind: "image", multiple: true });
      if (files.length > 0) {
        setPickedFiles((prev) => [...prev, ...files]);
      }
    } catch (err) {
      Alert.alert("Image Picker Error", extractApiError(err, "Could not select images."));
    } finally {
      setPickingImages(false);
    }
  };

  const inspectProductById = async (id: number) => {
    try {
      const full = await mobileApi.getProductById(id);
      setDetailProduct(full);
    } catch (err) {
      Alert.alert("Error", extractApiError(err));
    }
  };

  const products = useMemo(() => productsQuery.data || [], [productsQuery.data]);
  const categories = categoriesQuery.data || [];

  if (editorOpen) {
    return (
      <View style={styles.root}>
        <BrandHeader subtitle={editing ? `EDIT #${editing.id}` : "ADD PRODUCT"} />
        <View style={styles.modalHeader}>
          <TouchableOpacity
            onPress={() => setEditorOpen(false)}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.ink} />
            <Text style={styles.backBtnText}>BACK</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle} numberOfLines={1}>
            {editing ? `EDIT #${editing.id}` : "NEW PRODUCT"}
          </Text>
          <TouchableOpacity
            onPress={() => setEditorOpen(false)}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={22} color={COLORS.ink} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
          <Text style={styles.fieldLabel}>CATEGORY *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {categories.map((c: CategoryDTO) => (
              <TouchableOpacity
                key={c.id ?? c.name}
                onPress={() => setCategoryName(c.name)}
                style={[styles.pill, categoryName === c.name && styles.pillActive]}
              >
                <Text style={[styles.pillText, categoryName === c.name && styles.pillTextActive]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.fieldLabel}>PRODUCT NAME *</Text>
          <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Shirt name" />

          <Text style={styles.fieldLabel}>BRAND</Text>
          <TextInput value={brand} onChangeText={setBrand} style={styles.input} placeholder="Dhanya" />

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>PRICE (₹) *</Text>
              <TextInput
                value={price}
                onChangeText={setPrice}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>DISCOUNT (%)</Text>
              <TextInput
                value={discount}
                onChangeText={setDiscount}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Featured on Homepage</Text>
            <Switch value={featured} onValueChange={setFeatured} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Clothing Sizes (S - 4XL)</Text>
            <Switch
              value={hasDressSizes}
              onValueChange={(v) => {
                setHasDressSizes(v);
                if (v) setHasShoeSizes(false);
              }}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Shoe Sizes (7 - 13)</Text>
            <Switch
              value={hasShoeSizes}
              onValueChange={(v) => {
                setHasShoeSizes(v);
                if (v) setHasDressSizes(false);
              }}
            />
          </View>

          {hasDressSizes || hasShoeSizes ? (
            <View style={styles.sizeGrid}>
              {(hasDressSizes ? DRESS_SIZES : SHOE_SIZES).map((sz) => (
                <View key={sz} style={styles.sizeCell}>
                  <Text style={styles.sizeLabel}>{sz}</Text>
                  <TextInput
                    value={sizeMap[sz] || "0"}
                    onChangeText={(val) => setSizeMap((prev) => ({ ...prev, [sz]: val }))}
                    keyboardType="numeric"
                    style={styles.sizeInput}
                  />
                </View>
              ))}
            </View>
          ) : (
            <>
              <Text style={styles.fieldLabel}>STOCK QUANTITY *</Text>
              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
                style={styles.input}
              />
            </>
          )}

          <Text style={styles.fieldLabel}>DESCRIPTION</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            style={[styles.input, { height: 80, textAlignVertical: "top", paddingTop: 10 }]}
          />

          <TouchableOpacity
            onPress={pickImages}
            disabled={pickingImages}
            style={styles.pickBtn}
          >
            {pickingImages ? (
              <ActivityIndicator size="small" color={COLORS.ink} />
            ) : (
              <Ionicons name="cloud-upload-outline" size={18} color={COLORS.ink} />
            )}
            <Text style={styles.pickBtnText}>
              {pickingImages
                ? "OPENING GALLERY..."
                : `PICK PRODUCT IMAGES (${existingImages.length + pickedFiles.length})`}
            </Text>
          </TouchableOpacity>

          {pickedFiles.length > 0 && (
            <Text style={styles.selectedHint}>
              {pickedFiles.length} new image{pickedFiles.length > 1 ? "s" : ""} selected — tap ✕ to remove
            </Text>
          )}

          {(existingImages.length > 0 || pickedFiles.length > 0) && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginVertical: 10 }}
            >
              {existingImages.map((url, idx) => (
                <TouchableOpacity
                  key={`ex-${idx}-${url}`}
                  onPress={() =>
                    setExistingImages((prev) => prev.filter((_, i) => i !== idx))
                  }
                  style={styles.previewWrap}
                >
                  <Image source={{ uri: url }} style={styles.previewImg} resizeMode="cover" />
                  <Text style={styles.removeTag}>✕</Text>
                </TouchableOpacity>
              ))}
              {pickedFiles.map((f, idx) => (
                <TouchableOpacity
                  key={`pk-${idx}-${f.uri}`}
                  onPress={() => setPickedFiles((prev) => prev.filter((_, i) => i !== idx))}
                  style={styles.previewWrap}
                >
                  <Image source={{ uri: f.uri }} style={styles.previewImg} resizeMode="cover" />
                  <Text style={styles.newTag}>NEW</Text>
                  <Text style={styles.removeTag}>✕</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          <View style={styles.footerActions}>
            <TouchableOpacity
              onPress={() => setEditorOpen(false)}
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
                <Text style={styles.saveBtnText}>SAVE PRODUCT</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <BrandHeader subtitle="PRODUCTS" />

      <View style={styles.toolbar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search products via /products/search..."
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close" size={16} color={COLORS.muted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={openAdd} style={styles.addBtn}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>ADD</Text>
        </TouchableOpacity>
      </View>

      {/* Public API View Mode Pills + Category Filter */}
      <View style={styles.filtersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {(["ALL", "FEATURED", "RECENT", "FILTERED"] as CatalogMode[]).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => {
                setSelectedCategoryFilter("");
                setMode(m);
              }}
              style={[
                styles.pill,
                !selectedCategoryFilter && mode === m && styles.pillActive,
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  !selectedCategoryFilter && mode === m && styles.pillTextActive,
                ]}
              >
                {m === "FILTERED" ? "IN STOCK" : m}
              </Text>
            </TouchableOpacity>
          ))}
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id ?? cat.name}
              onPress={() =>
                setSelectedCategoryFilter((prev) => (prev === cat.name ? "" : cat.name))
              }
              style={[
                styles.pill,
                selectedCategoryFilter === cat.name && styles.pillActive,
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  selectedCategoryFilter === cat.name && styles.pillTextActive,
                ]}
              >
                {cat.name.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item, idx) => String(item.id ?? idx)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={productsQuery.isRefetching}
            onRefresh={() => productsQuery.refetch()}
          />
        }
        ListEmptyComponent={
          productsQuery.isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.ink} />
          ) : (
            <Text style={styles.emptyText}>No products found.</Text>
          )
        }
        renderItem={({ item }) => {
          const thumb = item.images?.split(",").map((s) => s.trim()).filter(Boolean)[0];
          const isInactive = item.isActive === false;
          return (
            <View style={[styles.card, isInactive && styles.cardInactive]}>
              <TouchableOpacity
                onPress={() => item.id && inspectProductById(item.id)}
                style={styles.cardTop}
              >
                {thumb ? (
                  <Image source={{ uri: thumb }} style={styles.thumb} />
                ) : (
                  <View style={styles.thumbPlaceholder}>
                    <Text style={styles.thumbPlaceholderText}>DFO</Text>
                  </View>
                )}
                <View style={styles.cardInfo}>
                  <View style={styles.idRow}>
                    <Text style={styles.idTag}>#{item.id}</Text>
                    {item.featured && <Text style={styles.featuredTag}>FEATURED</Text>}
                    {isInactive && <Text style={styles.inactiveTag}>INACTIVE</Text>}
                  </View>
                  <Text style={styles.prodName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.prodMeta}>
                    {item.categoryName || "Uncategorized"} · ₹{item.price} · {item.quantity} units
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() =>
                    item.id &&
                    quickActionMutation.mutate(() => mobileApi.increaseStock(item.id!, 1))
                  }
                  style={styles.miniAction}
                >
                  <Text style={styles.miniActionText}>+1 STK</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    item.id &&
                    quickActionMutation.mutate(() => mobileApi.decreaseStock(item.id!, 1))
                  }
                  style={styles.miniAction}
                >
                  <Text style={styles.miniActionText}>-1 STK</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    item.id &&
                    quickActionMutation.mutate(() =>
                      item.featured
                        ? mobileApi.unfeatureProduct(item.id!)
                        : mobileApi.featureProduct(item.id!)
                    )
                  }
                  style={styles.miniAction}
                >
                  <Text style={styles.miniActionText}>{item.featured ? "UNFEAT" : "FEATURE"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    item.id &&
                    quickActionMutation.mutate(() =>
                      isInactive
                        ? mobileApi.activateProduct(item.id!)
                        : mobileApi.deactivateProduct(item.id!)
                    )
                  }
                  style={styles.miniAction}
                >
                  <Text style={styles.miniActionText}>{isInactive ? "ACTIVATE" : "DISABLE"}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => openEdit(item)} style={styles.miniAction}>
                  <Text style={styles.miniActionText}>EDIT</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    if (!item.id) return;
                    Alert.alert("Delete Product", `Remove "${item.name}"?`, [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () =>
                          quickActionMutation.mutate(() => mobileApi.deleteProduct(item.id!)),
                      },
                    ]);
                  }}
                  style={[styles.miniAction, styles.deleteAction]}
                >
                  <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Product Detail Modal */}
      <Modal visible={Boolean(detailProduct)} transparent animationType="fade">
        <View style={styles.detailBackdrop}>
          <View style={styles.detailCard}>
            <Text style={styles.modalTitle}>PRODUCT #{detailProduct?.id}</Text>
            <Text style={styles.detailName}>{detailProduct?.name}</Text>
            <Text style={styles.detailSub}>
              {detailProduct?.categoryName} · ₹{detailProduct?.price} ({detailProduct?.discountPercentage}% off)
            </Text>
            <Text style={styles.detailDesc}>{detailProduct?.description}</Text>
            <TouchableOpacity
              onPress={() => setDetailProduct(null)}
              style={[styles.saveBtn, { marginTop: 14 }]}
            >
              <Text style={styles.saveBtnText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  toolbar: { flexDirection: "row", padding: 12, gap: 8, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  searchWrap: { flex: 1, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, height: 42, gap: 6, backgroundColor: COLORS.bg },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.ink },
  addBtn: { backgroundColor: COLORS.black, paddingHorizontal: 14, height: 42, flexDirection: "row", alignItems: "center", gap: 4 },
  addBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  filtersContainer: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  pill: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, backgroundColor: COLORS.surface },
  pillActive: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  pillText: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  pillTextActive: { color: "#FFFFFF" },
  listContent: { padding: 12, gap: 10, paddingBottom: 32 },
  emptyText: { textAlign: "center", color: COLORS.muted, marginTop: 40 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, padding: 12 },
  cardInactive: { opacity: 0.65 },
  cardTop: { flexDirection: "row", gap: 12 },
  thumb: { width: 56, height: 70, backgroundColor: COLORS.surfaceMuted },
  thumbPlaceholder: { width: 56, height: 70, backgroundColor: COLORS.surfaceMuted, alignItems: "center", justifyContent: "center" },
  thumbPlaceholderText: { fontSize: 10, color: COLORS.muted, fontWeight: "700" },
  cardInfo: { flex: 1, justifyContent: "center" },
  idRow: { flexDirection: "row", gap: 6, marginBottom: 4 },
  idTag: { fontSize: 10, fontWeight: "700", backgroundColor: COLORS.surfaceMuted, paddingHorizontal: 6, paddingVertical: 2 },
  featuredTag: { fontSize: 9, fontWeight: "700", backgroundColor: COLORS.amberBg, color: COLORS.amberText, paddingHorizontal: 6, paddingVertical: 2 },
  inactiveTag: { fontSize: 9, fontWeight: "700", backgroundColor: COLORS.dangerBg, color: COLORS.danger, paddingHorizontal: 6, paddingVertical: 2 },
  prodName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  prodMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  miniAction: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: COLORS.bg },
  miniActionText: { fontSize: 10, fontWeight: "700", color: COLORS.ink },
  deleteAction: { borderColor: "#FECACA", backgroundColor: COLORS.dangerBg },
  modalRoot: { flex: 1, backgroundColor: COLORS.surface, paddingTop: 44 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingRight: 8 },
  backBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1, color: COLORS.ink },
  closeBtn: { padding: 4 },
  modalTitle: { fontSize: 13, fontWeight: "700", letterSpacing: 1.4, color: COLORS.ink },
  footerActions: { flexDirection: "row", gap: 10, marginTop: 18 },
  cancelBtn: { borderWidth: 1, borderColor: COLORS.border, height: 46, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface },
  cancelBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2, color: COLORS.ink },
  modalBody: { padding: 16, paddingBottom: 48 },
  fieldLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1.2, color: COLORS.muted, marginBottom: 6, marginTop: 8 },
  input: { borderWidth: 1, borderColor: "#D1D5DB", height: 42, paddingHorizontal: 10, fontSize: 14, marginBottom: 6 },
  row2: { flexDirection: "row", gap: 10 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  switchLabel: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  sizeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 8 },
  sizeCell: { width: "22%", borderWidth: 1, borderColor: COLORS.border, padding: 6 },
  sizeLabel: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  sizeInput: { fontSize: 14, fontWeight: "600", marginTop: 2, padding: 0 },
  pickBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.ink, padding: 14, marginTop: 10 },
  pickBtnText: { fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  pickerAltRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  pickerAltBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderColor: COLORS.border, paddingVertical: 10, backgroundColor: COLORS.bg },
  pickerAltText: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: COLORS.ink },
  selectedHint: { fontSize: 11, color: COLORS.emerald, fontWeight: "600", marginTop: 8 },
  previewWrap: { position: "relative", marginRight: 8, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surfaceMuted },
  previewImg: { width: 84, height: 84, backgroundColor: COLORS.surfaceMuted },
  newTag: { position: "absolute", bottom: 2, left: 2, backgroundColor: "rgba(0,0,0,0.75)", color: "#FFF", fontSize: 8, fontWeight: "700", paddingHorizontal: 4, paddingVertical: 1 },
  removeTag: { position: "absolute", top: 2, right: 2, backgroundColor: "rgba(0,0,0,0.8)", color: "#FFF", fontSize: 10, paddingHorizontal: 4 },
  saveBtn: { backgroundColor: COLORS.black, height: 46, alignItems: "center", justifyContent: "center", marginTop: 16 },
  saveBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", letterSpacing: 1.5 },
  detailBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
  detailCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.ink, padding: 20 },
  detailName: { fontSize: 18, fontWeight: "600", marginTop: 8 },
  detailSub: { fontSize: 13, color: COLORS.muted, marginTop: 4 },
  detailDesc: { fontSize: 13, color: COLORS.ink, marginTop: 10, lineHeight: 20 },
});
