// DashboardScreen.js
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Menu,
  Wallet,
  Clock,
  PlayCircle,
  Lock,
  RefreshCw,
} from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import api from "./api";
import { theme } from "./theme";
import Typography from "./components/Typography";
import GaliDesawarEntryCard from "./GaliDesawarEntryCard";
import useAutoRefresh from "./hooks/useAutoRefresh";

const calculateMarketStatus = (openTimeStr, closeTimeStr, isActive) => {
  if (isActive === false) return "Paused";
  if (!openTimeStr || !closeTimeStr) return "Closed";

  const parseToMinutes = (timeStr) => {
    const [hours, minutes] = timeStr.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    return hours * 60 + minutes;
  };

  const openMins = parseToMinutes(openTimeStr);
  const closeMins = parseToMinutes(closeTimeStr);

  if (openMins === null || closeMins === null || openMins === closeMins) {
    return "Closed";
  }

  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  if (closeMins < openMins) {
    if (currentTime >= openMins || currentTime <= closeMins) return "Open";
    return "Closed";
  }

  if (currentTime >= openMins && currentTime <= closeMins) return "Open";
  if (currentTime < openMins) return "Upcoming";
  return "Closed";
};

const formatTo12Hour = (timeStr) => {
  if (!timeStr) return "--:--";
  const [hourStr, minuteStr = "00"] = timeStr.split(":");
  let hours = parseInt(hourStr, 10);
  const minutes = parseInt(minuteStr, 10);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) return "--:--";

  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${ampm}`;
};

export default function DashboardScreen({ user }) {
  const navigation = useNavigation();
  const [markets, setMarkets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [liveBalance, setLiveBalance] = useState(user?.balance || "0");
  const [, setTimeTick] = useState(0); // Forces status badges to update every minute

  const isFetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    if (user?.balance !== undefined) {
      setLiveBalance(user.balance);
    }
  }, [user?.balance]);

  // Keep Open / Upcoming / Closed badges live while user stays on screen
  useEffect(() => {
    const timer = setInterval(() => setTimeTick((t) => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboardData = useCallback(async ({ isPullRefresh = false } = {}) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (isPullRefresh) {
      setRefreshing(true);
    } else if (!hasLoadedOnceRef.current) {
      setLoading(true);
    }

    try {
      const [marketsRes, meRes] = await Promise.allSettled([
        api.get("/markets"),
        api.get("/auth/me"),
      ]);

      if (marketsRes.status === "fulfilled" && Array.isArray(marketsRes.value.data)) {
        setMarkets(marketsRes.value.data);
        setFetchError(null);
      } else {
        setFetchError("Could not refresh markets. Pull down or tap Retry.");
      }

      if (
        meRes.status === "fulfilled" &&
        meRes.value.data?.wallet_balance !== undefined
      ) {
        setLiveBalance(meRes.value.data.wallet_balance);
      }
    } finally {
      hasLoadedOnceRef.current = true;
      isFetchingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useAutoRefresh(loadDashboardData, 20000);

  const onRefresh = useCallback(() => {
    loadDashboardData({ isPullRefresh: true });
  }, [loadDashboardData]);

  const renderMarket = ({ item }) => {
    const currentStatus = calculateMarketStatus(
      item.open_time,
      item.close_time,
      item.is_active
    );

    let badgeStyle = styles.badgeInactive;
    let textStyle = styles.statusTextInactive;
    let StatusIcon = Lock;
    let iconColor = theme.colors.textMuted;

    if (currentStatus === "Paused") {
      badgeStyle = { backgroundColor: "#fee2e2" };
      textStyle = { color: "#ef4444" };
      StatusIcon = Lock;
      iconColor = "#ef4444";
    } else if (currentStatus === "Open") {
      badgeStyle = styles.badgeActive;
      textStyle = styles.statusTextActive;
      StatusIcon = PlayCircle;
      iconColor = theme.colors.success;
    } else if (currentStatus === "Upcoming") {
      badgeStyle = styles.badgeWarning;
      textStyle = styles.statusTextWarning;
      StatusIcon = Clock;
      iconColor = "#d97706";
    }

    const formattedOpenTime = item.open_time
      ? formatTo12Hour(item.open_time)
      : "--:--";

    const formattedCloseTime = item.close_time
      ? formatTo12Hour(item.close_time)
      : "--:--";

    return (
      <TouchableOpacity
        style={styles.gameCard}
        activeOpacity={0.7}
        onPress={() => {
          if (currentStatus === "Open") {
            navigation.navigate("MarketGame", {
              marketName: item.name,
              marketId: item.id,
              userId: user?.id,
            });
          } else {
            Alert.alert(
              item.name,
              `This market is currently ${currentStatus.toLowerCase()}.`
            );
          }
        }}
      >
        <View style={styles.gameHeader}>
          <View style={{ flex: 1 }}>
            <Typography weight="700" style={styles.gameTitle}>
              {item.name}
            </Typography>
            <Typography weight="700" style={styles.resultText}>
              {item.result_display || "***-**-***"}
            </Typography>
          </View>

          <View style={[styles.statusBadge, badgeStyle]}>
            <Typography weight="600" style={[styles.statusText, textStyle]}>
              {currentStatus.toUpperCase()}
            </Typography>
          </View>
        </View>

        <View style={styles.gameDetails}>
          <View style={styles.timeBlock}>
            <Typography style={styles.timeLabel}>
              Open:{" "}
              <Typography weight="600" style={styles.timeValue}>
                {formattedOpenTime}
              </Typography>
            </Typography>
          </View>

          <View style={styles.playAction}>
            <StatusIcon color={iconColor} size={24} />
          </View>

          <View style={[styles.timeBlock, { alignItems: "flex-end" }]}>
            <Typography style={styles.timeLabel}>
              Close:{" "}
              <Typography weight="600" style={styles.timeValue}>
                {formattedCloseTime}
              </Typography>
            </Typography>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <>
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Wallet color={theme.colors.primaryLight} size={20} />
            <Typography weight="500" style={styles.heroLabel}>
              Available Balance
            </Typography>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate("Funds")}
            style={styles.addMoneyBtn}
          >
            <Typography weight="600" style={styles.addMoneyText}>
              + Add
            </Typography>
          </TouchableOpacity>
        </View>
        <Typography weight="700" style={styles.heroAmount}>
          {liveBalance}
          <Typography style={styles.heroPts}> Pts</Typography>
        </Typography>
      </View>

      {fetchError && (
        <TouchableOpacity
          style={styles.errorBanner}
          onPress={() => loadDashboardData({ isPullRefresh: true })}
        >
          <Typography style={styles.errorBannerText}>{fetchError}</Typography>
          <RefreshCw color="#b91c1c" size={16} />
        </TouchableOpacity>
      )}

      <Typography weight="700" style={styles.sectionTitle}>
        Live Markets
      </Typography>
    </>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.centered} edges={["top", "left", "right"]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={theme.colors.background}
      />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.openDrawer()}
            style={styles.menuButton}
          >
            <Menu color={theme.colors.textDark} size={28} />
          </TouchableOpacity>
          <View>
            <Typography style={styles.greeting}>Good Morning,</Typography>
            <Typography weight="700" style={styles.username}>
              {user?.full_name || "Player"}
            </Typography>
          </View>
        </View>
      </View>

      <GaliDesawarEntryCard navigation={navigation} />

      <FlatList
        data={markets}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderMarket}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.background,
  },
  scrollContent: { padding: theme.spacing.m, paddingBottom: theme.spacing.xxl },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: theme.spacing.m,
    paddingTop: theme.spacing.m,
    paddingBottom: theme.spacing.s,
  },
  headerLeft: { flexDirection: "row", alignItems: "center" },
  menuButton: { marginRight: theme.spacing.m },
  greeting: { fontSize: 13, color: theme.colors.textMuted },
  username: { fontSize: 18, color: theme.colors.textDark },

  heroCard: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.xl,
    padding: theme.spacing.l,
    marginVertical: theme.spacing.m,
    ...theme.shadows.card,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.s,
  },
  heroLabel: {
    color: theme.colors.primaryLight,
    marginLeft: theme.spacing.s,
    fontSize: 14,
  },
  addMoneyBtn: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: theme.spacing.m,
    paddingVertical: theme.spacing.s,
    borderRadius: theme.radius.round,
  },
  addMoneyText: { color: theme.colors.surface, fontSize: 13 },
  heroAmount: {
    fontSize: 42,
    color: theme.colors.surface,
    marginTop: theme.spacing.xs,
  },
  heroPts: { fontSize: 20, color: theme.colors.primaryLight },

  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fee2e2",
    paddingHorizontal: theme.spacing.m,
    paddingVertical: theme.spacing.s,
    borderRadius: theme.radius.m,
    marginBottom: theme.spacing.s,
  },
  errorBannerText: { color: "#b91c1c", fontSize: 13, flex: 1, marginRight: 8 },

  sectionTitle: {
    fontSize: 18,
    marginVertical: theme.spacing.m,
    marginLeft: theme.spacing.xs,
    color: theme.colors.textDark,
  },

  gameCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.l,
    padding: theme.spacing.m,
    marginBottom: theme.spacing.m,
    ...theme.shadows.card,
  },
  gameHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.s,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingBottom: theme.spacing.s,
  },
  gameTitle: { fontSize: 16, color: theme.colors.textDark },
  resultText: {
    fontSize: 20,
    color: theme.colors.primary,
    letterSpacing: 1.5,
    marginTop: 2,
  },

  statusBadge: {
    paddingHorizontal: theme.spacing.m,
    paddingVertical: 6,
    borderRadius: theme.radius.round,
  },
  badgeActive: { backgroundColor: theme.colors.successLight },
  badgeWarning: { backgroundColor: "#fef3c7" },
  badgeInactive: { backgroundColor: theme.colors.background },

  statusText: { fontSize: 12 },
  statusTextActive: { color: theme.colors.success },
  statusTextWarning: { color: "#d97706" },
  statusTextInactive: { color: theme.colors.textMuted },

  gameDetails: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  timeBlock: { flex: 1 },
  timeLabel: { fontSize: 12, color: theme.colors.textMuted },
  timeValue: { fontSize: 12, color: theme.colors.textDark },
  playAction: {
    paddingHorizontal: theme.spacing.s,
    justifyContent: "center",
    alignItems: "center",
  },
});