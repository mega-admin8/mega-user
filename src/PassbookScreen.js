// PassbookScreen.js
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
  RefreshControl,
} from "react-native";
import {
  Calendar,
  Search,
  Wallet,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import api from "./api";
import useAutoRefresh from "./hooks/useAutoRefresh";

const getThirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d;
};

const formatDisplayDate = (date) => {
  return `${String(date.getDate()).padStart(2, "0")}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}-${date.getFullYear()}`;
};

const formatApiDate = (date) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
};

const getTransactionDetails = (type) => {
  const txType = type ? type.toUpperCase() : "UNKNOWN";

  switch (txType) {
    case "WIN":
    case "WINNING":
      return { title: "Winning Amount", isPositive: true };
    case "BET":
    case "BID":
    case "PLAY":
      return { title: "Bid Placed", isPositive: false };
    case "ADMIN_CREDIT":
    case "CREDIT":
    case "DEPOSIT":
    case "ADD":
      return { title: "Funds Added", isPositive: true };
    case "ADMIN_DEBIT":
    case "DEBIT":
    case "WITHDRAW":
    case "DEDUCT":
      return { title: "Funds Deducted", isPositive: false };
    default:
      return { title: `${txType}`, isPositive: false };
  }
};

export default function PassbookScreen() {
  const [startDate, setStartDate] = useState(getThirtyDaysAgo);
  const [endDate, setEndDate] = useState(() => new Date());
  const [appliedRange, setAppliedRange] = useState(() => ({
    start: getThirtyDaysAgo(),
    end: new Date(),
    trigger: 0,
  }));

  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const [passbookData, setPassbookData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const isFetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);
  const isFirstFilterEffectRef = useRef(true);

  const fetchPassbook = useCallback(
    async ({ isPullRefresh = false, forceLoader = false } = {}) => {
      if (isFetchingRef.current && !forceLoader) return;
      isFetchingRef.current = true;

      if (isPullRefresh) {
        setRefreshing(true);
      } else if (forceLoader || !hasLoadedOnceRef.current) {
        setIsLoading(true);
      }

      try {
        const startStr = formatApiDate(appliedRange.start);
        const endStr = formatApiDate(appliedRange.end);

        const response = await api.get(
          `/user/passbook?page=${page}&startDate=${startStr}&endDate=${endStr}`
        );

        setPassbookData(response.data?.data || []);
        setTotalPages(Math.max(1, response.data?.pagination?.totalPages || 1));
      } catch (error) {
        console.log("Error fetching passbook:", error);
      } finally {
        hasLoadedOnceRef.current = true;
        isFetchingRef.current = false;
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [appliedRange, page]
  );

  // Replaces useFocusEffect: refreshes on focus, app resume, and every 20 seconds
  useAutoRefresh(fetchPassbook, 20000);

  // Trigger visible loader only when user changes page or taps Filter
  useEffect(() => {
    if (isFirstFilterEffectRef.current) {
      isFirstFilterEffectRef.current = false;
      return;
    }
    fetchPassbook({ forceLoader: true });
  }, [fetchPassbook]);

  const onRefresh = useCallback(() => {
    fetchPassbook({ isPullRefresh: true });
  }, [fetchPassbook]);

  const handleManualFilter = () => {
    setPage(1);
    setAppliedRange({
      start: new Date(startDate),
      end: new Date(endDate),
      trigger: Date.now(),
    });
  };

  const onChangeStart = (event, selectedDate) => {
    setShowStartPicker(Platform.OS === "ios");
    if (selectedDate) setStartDate(selectedDate);
  };

  const onChangeEnd = (event, selectedDate) => {
    setShowEndPicker(Platform.OS === "ios");
    if (selectedDate) setEndDate(selectedDate);
  };

  const renderTransactionCard = ({ item }) => {
    const { title, isPositive } = getTransactionDetails(item.type);

    const txDateObj = new Date(item.created_at);
    const displayDate = txDateObj.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const displayTime = txDateObj.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return (
      <View style={styles.dataCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.titleText}>{title}</Text>
          <Text style={styles.dateText}>
            {displayDate} {displayTime}
          </Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.detailLabel}>
            Txn ID: <Text style={styles.detailValue}>#{item.id}</Text>
          </Text>

          <View
            style={isPositive ? styles.amountBadgeGreen : styles.amountBadgeRed}
          >
            <Text
              style={isPositive ? styles.amountTextGreen : styles.amountTextRed}
            >
              {isPositive ? "+" : "-"}
              {item.amount} Pts
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Wallet color="#ccc" size={48} />
      </View>
      <Text style={styles.emptyTitle}>No Transactions</Text>
      <Text style={styles.emptySub}>
        No transactions found for this date range.
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* FILTER SECTION */}
      <View style={styles.filterCard}>
        <View style={styles.dateRow}>
          <View style={styles.dateInputContainer}>
            <Text style={styles.label}>Start Date</Text>
            <TouchableOpacity
              style={styles.inputBox}
              onPress={() => setShowStartPicker(true)}
            >
              <Calendar color="#888" size={18} style={styles.icon} />
              <Text style={styles.inputText}>
                {formatDisplayDate(startDate)}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.dateInputContainer}>
            <Text style={styles.label}>End Date</Text>
            <TouchableOpacity
              style={styles.inputBox}
              onPress={() => setShowEndPicker(true)}
            >
              <Calendar color="#888" size={18} style={styles.icon} />
              <Text style={styles.inputText}>{formatDisplayDate(endDate)}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <TouchableOpacity
          style={styles.searchButton}
          onPress={handleManualFilter}
        >
          <Search color="#fff" size={18} style={{ marginRight: 8 }} />
          <Text style={styles.searchButtonText}>Filter</Text>
        </TouchableOpacity>
      </View>

      {/* DATE PICKERS */}
      {showStartPicker && (
        <DateTimePicker
          value={startDate}
          mode="date"
          display="default"
          onChange={onChangeStart}
          maximumDate={new Date()}
        />
      )}
      {showEndPicker && (
        <DateTimePicker
          value={endDate}
          mode="date"
          display="default"
          onChange={onChangeEnd}
          maximumDate={new Date()}
        />
      )}

      {/* LIST SECTION */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <ActivityIndicator
            size="large"
            color="#6a0dad"
            style={{ marginTop: 50 }}
          />
        ) : (
          <FlatList
            data={passbookData}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderTransactionCard}
            ListEmptyComponent={renderEmptyState}
            contentContainerStyle={
              passbookData.length === 0 ? { flex: 1 } : { paddingBottom: 20 }
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={["#6a0dad"]}
                tintColor="#6a0dad"
              />
            }
          />
        )}
      </View>

      {/* PAGINATION SECTION */}
      {passbookData.length > 0 && (
        <View style={styles.paginationContainer}>
          <TouchableOpacity
            style={[styles.pageButton, page === 1 && styles.pageButtonDisabled]}
            disabled={page === 1}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft color={page === 1 ? "#aaa" : "#6a0dad"} size={20} />
            <Text
              style={[styles.pageText, page === 1 && styles.pageTextDisabled]}
            >
              Prev
            </Text>
          </TouchableOpacity>

          <Text style={styles.pageIndicator}>
            {page} / {totalPages}
          </Text>

          <TouchableOpacity
            style={[
              styles.pageButton,
              page >= totalPages && styles.pageButtonDisabled,
            ]}
            disabled={page >= totalPages}
            onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <Text
              style={[
                styles.pageText,
                page >= totalPages && styles.pageTextDisabled,
              ]}
            >
              Next
            </Text>
            <ChevronRight
              color={page >= totalPages ? "#aaa" : "#6a0dad"}
              size={20}
            />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f5f8" },

  filterCard: {
    backgroundColor: "#fff",
    margin: 15,
    padding: 15,
    borderRadius: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  dateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  dateInputContainer: { flex: 0.48 },
  label: { fontSize: 12, fontWeight: "600", color: "#555", marginBottom: 6 },

  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: "#eaeaea",
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 44,
  },
  inputText: { flex: 1, fontSize: 14, color: "#333" },
  icon: { marginRight: 8 },

  searchButton: {
    flexDirection: "row",
    backgroundColor: "#6a0dad",
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  searchButtonText: { color: "#fff", fontSize: 15, fontWeight: "bold" },

  listContainer: { flex: 1, paddingHorizontal: 15 },

  dataCard: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    paddingBottom: 10,
    marginBottom: 10,
  },
  titleText: { fontSize: 16, fontWeight: "700", color: "#333" },
  dateText: { fontSize: 12, color: "#888" },
  cardBody: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  detailLabel: { fontSize: 13, color: "#666", marginBottom: 4 },
  detailValue: { fontWeight: "600", color: "#333" },

  amountBadgeRed: {
    backgroundColor: "#fdf2f2",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  amountTextRed: { fontSize: 14, fontWeight: "bold", color: "#d9534f" },
  amountBadgeGreen: {
    backgroundColor: "#eefcf4",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  amountTextGreen: { fontSize: 14, fontWeight: "bold", color: "#28a745" },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 40,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    paddingHorizontal: 40,
  },

  paginationContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },
  pageButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: "#f0e6fa",
  },
  pageButtonDisabled: { backgroundColor: "#f5f5f5" },
  pageText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6a0dad",
    marginHorizontal: 4,
  },
  pageTextDisabled: { color: "#aaa" },
  pageIndicator: { fontSize: 14, fontWeight: "600", color: "#555" },
});