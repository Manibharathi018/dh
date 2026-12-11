import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { extractApiError } from "../api/client";
import { mobileApi } from "../api/services";
import { BrandHeader } from "../components/BrandHeader";
import { COLORS } from "../theme";
import { OrderDTO, OrderStatus, PaymentDTO } from "../types";

const STATUSES: OrderStatus[] = ["PENDING", "ORDERED", "DISPATCHED", "CANCELLED", "FAILED"];

export function OrdersScreen() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentDTO | null>(null);

  const ordersQuery = useQuery({
    queryKey: ["mobile-orders"],
    queryFn: () => mobileApi.getAllOrders(0, 50),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["mobile-orders"] });
    queryClient.invalidateQueries({ queryKey: ["admin-totals"] });
    queryClient.invalidateQueries({ queryKey: ["admin-recent-orders"] });
  };

  const mutation = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      invalidate();
      Alert.alert("Success", "Order updated.");
    },
    onError: (err) => Alert.alert("Error", extractApiError(err)),
  });

  const openOrder = async (order: OrderDTO) => {
    setSelectedOrder(order);
    setPaymentInfo(null);
    try {
      const [fresh, pay] = await Promise.all([
        mobileApi.getOrderById(order.id),
        mobileApi.getPaymentByOrderId(order.id).catch(() => null),
      ]);
      setSelectedOrder(fresh);
      setPaymentInfo(pay);
    } catch {
      // Keep initial order object
    }
  };

  const q = search.trim().toLowerCase().replace(/^#/, "");
  const orders = (ordersQuery.data?.content || []).filter((o) => {
    const matchStatus = statusFilter === "ALL" || o.orderStatus === statusFilter;
    const matchSearch =
      !q ||
      String(o.id).includes(q) ||
      o.user?.name?.toLowerCase().includes(q) ||
      o.user?.userName?.toLowerCase().includes(q) ||
      o.orderItems?.some((i) => i.product?.name?.toLowerCase().includes(q));
    return matchStatus && matchSearch;
  });

  return (
    <View style={styles.root}>
      <BrandHeader subtitle="ORDERS" />
      <View style={styles.toolbar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search order ID, user, or item..."
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
        </View>
      </View>

      <View style={styles.pillsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {["ALL", ...STATUSES].map((st) => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.pill, statusFilter === st && styles.pillActive]}
            >
              <Text style={[styles.pillText, statusFilter === st && styles.pillTextActive]}>
                {st}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={ordersQuery.isRefetching}
            onRefresh={() => ordersQuery.refetch()}
          />
        }
        ListEmptyComponent={
          ordersQuery.isLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.ink} />
          ) : (
            <Text style={styles.emptyText}>No matching orders.</Text>
          )
        }
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => openOrder(item)} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.orderId}>Order #{item.id}</Text>
              <Text style={styles.statusTag}>{item.orderStatus}</Text>
            </View>
            <Text style={styles.meta}>
              {item.user?.name || item.user?.userName || "Guest / Deleted User"} ·{" "}
              {new Date(item.orderDate).toLocaleDateString()}
            </Text>
            <View style={styles.cardBottom}>
              <Text style={styles.meta}>{item.numberOfItems} items</Text>
              <Text style={styles.total}>₹{item.totalPrice}</Text>
            </View>
          </TouchableOpacity>
        )}
      />

      <Modal visible={Boolean(selectedOrder)} animationType="slide">
        {selectedOrder && (
          <View style={styles.modalRoot}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ORDER #{selectedOrder.id}</Text>
              <TouchableOpacity onPress={() => setSelectedOrder(null)}>
                <Ionicons name="close" size={24} color={COLORS.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.sectionLabel}>CUSTOMER & SHIPPING</Text>
              <Text style={styles.detailText}>
                {selectedOrder.user?.name || "N/A"} ({selectedOrder.user?.userName || "N/A"})
              </Text>
              {selectedOrder.shippingAddress && (
                <Text style={styles.detailSub}>
                  {[
                    selectedOrder.shippingAddress.doorNumber,
                    selectedOrder.shippingAddress.street,
                    selectedOrder.shippingAddress.city,
                    selectedOrder.shippingAddress.state,
                    selectedOrder.shippingAddress.pinCode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </Text>
              )}

              <Text style={styles.sectionLabel}>PAYMENT</Text>
              <Text style={styles.detailSub}>
                {paymentInfo
                  ? `${paymentInfo.paymentMethod} · ${paymentInfo.paymentStatus} · ${paymentInfo.razorpayPaymentId || paymentInfo.razorpayOrderId || ""}`
                  : "No payment record attached"}
              </Text>

              <Text style={styles.sectionLabel}>ITEMS ({selectedOrder.orderItems?.length || 0})</Text>
              {selectedOrder.orderItems?.map((oi, idx) => (
                <View key={idx} style={styles.itemRow}>
                  <Text style={styles.detailText}>
                    {oi.product?.name} {oi.size ? `(${oi.size})` : ""} × {oi.quantity}
                  </Text>
                  <Text style={styles.detailText}>₹{oi.price}</Text>
                </View>
              ))}

              <Text style={styles.sectionLabel}>UPDATE STATUS</Text>
              <View style={styles.statusGrid}>
                {STATUSES.map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() =>
                      mutation.mutate(async () => {
                        const updated = await mobileApi.updateOrderStatus(selectedOrder.id, st);
                        setSelectedOrder(updated);
                      })
                    }
                    style={[
                      styles.statusBtn,
                      selectedOrder.orderStatus === st && styles.statusBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBtnText,
                        selectedOrder.orderStatus === st && { color: "#FFFFFF" },
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.dangerActions}>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert("Refund Order", `Issue Razorpay refund for #${selectedOrder.id}?`, [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Refund",
                        style: "destructive",
                        onPress: () =>
                          mutation.mutate(() => mobileApi.refundOrder(selectedOrder.id)),
                      },
                    ])
                  }
                  style={styles.warnBtn}
                >
                  <Text style={styles.warnBtnText}>RAZORPAY REFUND</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert("Delete Order", `Delete order #${selectedOrder.id}?`, [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () =>
                          mutation.mutate(async () => {
                            await mobileApi.deleteOrder(selectedOrder.id);
                            setSelectedOrder(null);
                          }),
                      },
                    ])
                  }
                  style={styles.delBtn}
                >
                  <Text style={styles.delBtnText}>DELETE ORDER</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  toolbar: { padding: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  searchWrap: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, height: 42, gap: 6, backgroundColor: COLORS.bg },
  searchInput: { flex: 1, fontSize: 13 },
  pillsRow: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  pill: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8 },
  pillActive: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  pillText: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  pillTextActive: { color: "#FFFFFF" },
  listContent: { padding: 12, gap: 10, paddingBottom: 32 },
  emptyText: { textAlign: "center", color: COLORS.muted, marginTop: 40 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, padding: 14 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderId: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  statusTag: { fontSize: 10, fontWeight: "700", borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 2 },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  total: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  modalRoot: { flex: 1, backgroundColor: COLORS.surface, paddingTop: 44 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalTitle: { fontSize: 14, fontWeight: "700", letterSpacing: 1.5 },
  modalBody: { padding: 16, paddingBottom: 40 },
  sectionLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1.2, color: COLORS.muted, marginTop: 16, marginBottom: 6 },
  detailText: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  detailSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  itemRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  statusGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusBtn: { borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 8 },
  statusBtnActive: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  statusBtnText: { fontSize: 11, fontWeight: "700", color: COLORS.ink },
  dangerActions: { flexDirection: "row", gap: 10, marginTop: 24 },
  warnBtn: { flex: 1, borderWidth: 1, borderColor: "#FDE68A", backgroundColor: COLORS.amberBg, height: 44, alignItems: "center", justifyContent: "center" },
  warnBtnText: { fontSize: 11, fontWeight: "700", color: COLORS.amberText },
  delBtn: { flex: 1, borderWidth: 1, borderColor: "#FECACA", backgroundColor: COLORS.dangerBg, height: 44, alignItems: "center", justifyContent: "center" },
  delBtnText: { fontSize: 11, fontWeight: "700", color: COLORS.danger },
});
