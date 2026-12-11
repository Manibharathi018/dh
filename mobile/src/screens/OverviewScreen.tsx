import React, { useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "../api/services";
import { BrandHeader } from "../components/BrandHeader";
import { COLORS } from "../theme";
import { OrderStatus } from "../types";

const ORDER_STATUSES: OrderStatus[] = ["PENDING", "ORDERED", "DISPATCHED", "CANCELLED", "FAILED"];

function getStatusColors(status: string) {
  if (status === "DISPATCHED") return { bg: COLORS.emeraldBg, text: COLORS.emerald, border: "#A7F3D0" };
  if (status === "ORDERED") return { bg: COLORS.blueBg, text: COLORS.blue, border: "#BFDBFE" };
  if (status === "CANCELLED" || status === "FAILED") {
    return { bg: COLORS.dangerBg, text: COLORS.danger, border: "#FECACA" };
  }
  return { bg: COLORS.amberBg, text: COLORS.amberText, border: "#FDE68A" };
}

export function OverviewScreen() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reportStatus, setReportStatus] = useState<OrderStatus>("ORDERED");

  const totalsQuery = useQuery({
    queryKey: ["admin-totals"],
    queryFn: mobileApi.getDashboardTotals,
  });

  const recentOrdersQuery = useQuery({
    queryKey: ["admin-recent-orders"],
    queryFn: () => mobileApi.getRecentOrders(5),
  });

  const salesQuery = useQuery({
    queryKey: ["admin-sales-breakdown"],
    queryFn: async () => {
      const [today, monthly, totalRevenue] = await Promise.all([
        mobileApi.getTodaySales(),
        mobileApi.getMonthlySales(),
        mobileApi.getTotalRevenue(),
      ]);
      return { today, monthly, totalRevenue };
    },
  });

  const productStatsQuery = useQuery({
    queryKey: ["admin-product-stats"],
    queryFn: () => mobileApi.getProductStats(5),
  });

  const statusReportQuery = useQuery({
    queryKey: ["admin-status-report", reportStatus],
    queryFn: () => mobileApi.getDashboardOrdersByStatus(reportStatus),
  });

  const betweenReportQuery = useQuery({
    queryKey: ["admin-between-report", startDate, endDate],
    queryFn: () => mobileApi.getOrdersBetween(startDate, endDate),
    enabled: Boolean(startDate && endDate),
  });

  const healthQuery = useQuery({
    queryKey: ["backend-health"],
    queryFn: mobileApi.getHealth,
  });

  const refreshing =
    totalsQuery.isRefetching ||
    recentOrdersQuery.isRefetching ||
    salesQuery.isRefetching ||
    productStatsQuery.isRefetching;

  const onRefresh = () => {
    totalsQuery.refetch();
    recentOrdersQuery.refetch();
    salesQuery.refetch();
    productStatsQuery.refetch();
    statusReportQuery.refetch();
    betweenReportQuery.refetch();
    healthQuery.refetch();
  };

  const totals = totalsQuery.data;
  const kpis = [
    {
      label: "TOTAL REVENUE",
      value: `₹${Math.round(totals?.totalRevenue || 0).toLocaleString("en-IN")}`,
      icon: "cash-outline" as const,
      bg: COLORS.emeraldBg,
      color: COLORS.emerald,
    },
    {
      label: "TOTAL ORDERS",
      value: String(totals?.totalOrders || 0),
      icon: "cart-outline" as const,
      bg: COLORS.blueBg,
      color: COLORS.blue,
    },
    {
      label: "TOTAL PRODUCTS",
      value: String(totals?.totalProducts || 0),
      icon: "cube-outline" as const,
      bg: COLORS.amberBg,
      color: COLORS.amberText,
    },
    {
      label: "PENDING ORDERS",
      value: String(totals?.pendingOrders || 0),
      icon: "alert-circle-outline" as const,
      bg: COLORS.dangerBg,
      color: COLORS.danger,
    },
  ];

  return (
    <View style={styles.root}>
      <BrandHeader subtitle="OVERVIEW" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.pageTitle}>Overview</Text>
            <Text style={styles.pageSub}>Real-time sales, inventory, and order metrics.</Text>
          </View>
          <View style={styles.healthBadge}>
            <View
              style={[
                styles.healthDot,
                { backgroundColor: healthQuery.data?.status === "ok" ? COLORS.emerald : COLORS.danger },
              ]}
            />
            <Text style={styles.healthText}>
              {healthQuery.data?.status === "ok" ? "API OK" : "CHECKING"}
            </Text>
          </View>
        </View>

        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          {kpis.map((kpi) => (
            <View key={kpi.label} style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel}>{kpi.label}</Text>
                <View style={[styles.kpiIconBox, { backgroundColor: kpi.bg }]}>
                  <Ionicons name={kpi.icon} size={18} color={kpi.color} />
                </View>
              </View>
              {totalsQuery.isLoading ? (
                <ActivityIndicator size="small" color={COLORS.ink} />
              ) : (
                <Text style={styles.kpiValue}>{kpi.value}</Text>
              )}
            </View>
          ))}
        </View>

        {/* Sales Breakdown */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>SALES & REVENUE REPORTS</Text>
          <View style={styles.salesRow}>
            <View style={styles.salesCol}>
              <Text style={styles.miniLabel}>TODAY</Text>
              <Text style={styles.miniValue}>
                ₹{Math.round(salesQuery.data?.today || 0).toLocaleString("en-IN")}
              </Text>
            </View>
            <View style={styles.salesCol}>
              <Text style={styles.miniLabel}>THIS MONTH</Text>
              <Text style={styles.miniValue}>
                ₹{Math.round(salesQuery.data?.monthly || 0).toLocaleString("en-IN")}
              </Text>
            </View>
            <View style={styles.salesCol}>
              <Text style={styles.miniLabel}>ALL-TIME</Text>
              <Text style={styles.miniValue}>
                ₹{Math.round(salesQuery.data?.totalRevenue || 0).toLocaleString("en-IN")}
              </Text>
            </View>
          </View>
        </View>

        {/* Catalog & Stock Health */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>CATALOG & STOCK STATS</Text>
          <View style={styles.statsWrap}>
            <StatPill label="ACTIVE" value={productStatsQuery.data?.active ?? 0} />
            <StatPill label="INACTIVE" value={productStatsQuery.data?.inactive ?? 0} />
            <StatPill label="FEATURED" value={productStatsQuery.data?.featured ?? 0} />
            <StatPill label="LOW STOCK (≤5)" value={productStatsQuery.data?.lowStockCount ?? 0} warn />
            <StatPill label="OUT OF STOCK" value={productStatsQuery.data?.outOfStock ?? 0} danger />
          </View>
          {(productStatsQuery.data?.lowStockItems?.length ?? 0) > 0 && (
            <View style={styles.lowStockBox}>
              <Text style={styles.lowStockHeader}>LOW STOCK ALERTS</Text>
              {productStatsQuery.data!.lowStockItems.slice(0, 5).map((p) => (
                <Text key={p.id} style={styles.lowStockItem} numberOfLines={1}>
                  #{p.id} · {p.name} ({p.quantity} left)
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* Recent Orders */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>RECENT ORDERS</Text>
          {recentOrdersQuery.isLoading ? (
            <ActivityIndicator color={COLORS.ink} />
          ) : !recentOrdersQuery.data?.length ? (
            <Text style={styles.emptyText}>No orders have been placed yet.</Text>
          ) : (
            recentOrdersQuery.data.map((order) => {
              const sc = getStatusColors(order.orderStatus);
              return (
                <View key={order.id} style={styles.orderRow}>
                  <View>
                    <Text style={styles.orderId}>#{order.id}</Text>
                    <Text style={styles.orderDate}>
                      {new Date(order.orderDate).toLocaleDateString()} · {order.numberOfItems} items
                    </Text>
                  </View>
                  <View style={styles.orderRight}>
                    <View style={[styles.statusBadge, { backgroundColor: sc.bg, borderColor: sc.border }]}>
                      <Text style={[styles.statusText, { color: sc.text }]}>{order.orderStatus}</Text>
                    </View>
                    <Text style={styles.orderAmount}>₹{order.totalPrice}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Orders by Date Range & Status */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>DATE RANGE & STATUS QUERIES</Text>
          <View style={styles.dateRow}>
            <TextInput
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              style={styles.dateInput}
            />
            <Text style={styles.toText}>to</Text>
            <TextInput
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              style={styles.dateInput}
            />
            <TouchableOpacity
              onPress={() => betweenReportQuery.refetch()}
              style={styles.queryBtn}
            >
              <Text style={styles.queryBtnText}>GO</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.reportSummary}>
            Orders in range: {betweenReportQuery.data?.length ?? 0}
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillBar}>
            {ORDER_STATUSES.map((st) => (
              <TouchableOpacity
                key={st}
                onPress={() => setReportStatus(st)}
                style={[styles.filterPill, reportStatus === st && styles.filterPillActive]}
              >
                <Text style={[styles.filterPillText, reportStatus === st && styles.filterPillTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={styles.reportSummary}>
            Orders with status {reportStatus}: {statusReportQuery.data?.length ?? 0}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function StatPill({
  label,
  value,
  warn,
  danger,
}: {
  label: string;
  value: number;
  warn?: boolean;
  danger?: boolean;
}) {
  return (
    <View
      style={[
        styles.statPill,
        warn && { borderColor: "#FDE68A", backgroundColor: COLORS.amberBg },
        danger && { borderColor: "#FECACA", backgroundColor: COLORS.dangerBg },
      ]}
    >
      <Text style={styles.statPillLabel}>{label}</Text>
      <Text style={styles.statPillValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, gap: 16, paddingBottom: 32 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pageTitle: { fontSize: 24, fontWeight: "600", color: COLORS.ink },
  pageSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  healthBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  healthDot: { width: 8, height: 8, borderRadius: 4 },
  healthText: { fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: {
    width: "48.4%",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  kpiTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  kpiLabel: { fontSize: 10, fontWeight: "600", color: COLORS.muted, letterSpacing: 0.8, flex: 1 },
  kpiIconBox: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontSize: 22, fontWeight: "700", color: COLORS.ink, fontVariant: ["tabular-nums"] },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: COLORS.ink,
    marginBottom: 12,
  },
  salesRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  salesCol: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  miniLabel: { fontSize: 9, fontWeight: "700", color: COLORS.muted, letterSpacing: 1 },
  miniValue: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginTop: 4 },
  statsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statPill: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: "30%",
  },
  statPillLabel: { fontSize: 9, fontWeight: "700", color: COLORS.muted, letterSpacing: 0.8 },
  statPillValue: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 2 },
  lowStockBox: {
    marginTop: 12,
    padding: 10,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  lowStockHeader: { fontSize: 10, fontWeight: "700", color: COLORS.amberText, marginBottom: 4 },
  lowStockItem: { fontSize: 12, color: COLORS.ink, marginTop: 2 },
  emptyText: { fontSize: 13, color: COLORS.muted, textAlign: "center", paddingVertical: 16 },
  orderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  orderId: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  orderDate: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  orderRight: { alignItems: "flex-end", gap: 4 },
  statusBadge: { borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  statusText: { fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  orderAmount: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    height: 38,
    paddingHorizontal: 8,
    fontSize: 12,
    backgroundColor: COLORS.bg,
  },
  toText: { fontSize: 12, color: COLORS.muted },
  queryBtn: { backgroundColor: COLORS.black, height: 38, paddingHorizontal: 14, justifyContent: "center" },
  queryBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  reportSummary: { fontSize: 12, color: COLORS.muted, marginTop: 8 },
  pillBar: { marginTop: 12 },
  filterPill: {
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    backgroundColor: COLORS.surface,
  },
  filterPillActive: { backgroundColor: COLORS.black, borderColor: COLORS.black },
  filterPillText: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  filterPillTextActive: { color: "#FFFFFF" },
});
