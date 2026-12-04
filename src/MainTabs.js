// src/MainTabs.js
import React, { useCallback, useEffect, useRef } from "react";
import { Linking, Alert, StyleSheet } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  ActivitySquare,
  BookText,
  Home,
  CircleDollarSign,
  MessageCircle,
} from "lucide-react-native";

import DashboardScreen from "./DashboardScreen";
import MyBidsScreen from "./MyBidsScreen";
import PassbookScreen from "./PassbookScreen";
import FundsScreen from "./FundsScreen";
import api from "./api";

const Tab = createBottomTabNavigator();
const DummySupportScreen = () => null;

export default function MainTabs({ user, onLogout }) {
  const supportNumberRef = useRef(null);
  const isOpeningSupportRef = useRef(false);

  // Prefetch WhatsApp support number once so the Support tab opens immediately
  useEffect(() => {
    api
      .get("/admin/settings")
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data[0] : res.data;
        if (data?.whatsapp_number) {
          supportNumberRef.current = data.whatsapp_number;
        }
      })
      .catch(() => {});
  }, []);

  // const openWhatsApp = useCallback(async () => {
  //   if (isOpeningSupportRef.current) return;
  //   isOpeningSupportRef.current = true;

  //   try {
  //     let rawNumber = supportNumberRef.current;

  //     if (!rawNumber) {
  //       const response = await api.get("/admin/settings");
  //       const data = Array.isArray(response.data)
  //         ? response.data[0]
  //         : response.data;
  //       rawNumber = data?.whatsapp_number || "";
  //       if (rawNumber) supportNumberRef.current = rawNumber;
  //     }

  //     const cleanPhone = rawNumber.replace(/[^0-9]/g, "");
  //     if (!cleanPhone) {
  //       Alert.alert("Unavailable", "Support number is not configured yet.");
  //       return;
  //     }

  //     const message = encodeURIComponent(
  //       "Hello Support, I need help with MegaPlay."
  //     );
  //     const url = `https://wa.me/${cleanPhone}?text=${message}`;

  //     await Linking.openURL(url);
  //   } catch (error) {
  //     console.error("WhatsApp support error:", error);
  //     Alert.alert(
  //       "Error",
  //       "Could not open WhatsApp. Make sure WhatsApp is installed on your device."
  //     );
  //   } finally {
  //     isOpeningSupportRef.current = false;
  //   }
  // }, []);

  const openWhatsApp = useCallback(async () => {
  if (isOpeningSupportRef.current) return;
  isOpeningSupportRef.current = true;

  try {
    let rawNumber = supportNumberRef.current || "";
    try {
      const response = await api.get("/admin/settings");
      const data = Array.isArray(response.data) ? response.data[0] : response.data;
      if (data?.whatsapp_number) {
        rawNumber = data.whatsapp_number;
        supportNumberRef.current = rawNumber;
      }
    } catch {
      // Fall back to last known number if offline
    }

    const cleanPhone = rawNumber.replace(/[^0-9]/g, "");
    if (!cleanPhone) {
      Alert.alert("Unavailable", "Support number is not configured yet.");
      return;
    }

    const message = encodeURIComponent("Hello Support, I need help with MegaPlay.");
    await Linking.openURL(`https://wa.me/${cleanPhone}?text=${message}`);
  } catch (error) {
    Alert.alert("Error", "Could not open WhatsApp. Make sure WhatsApp is installed.");
  } finally {
    isOpeningSupportRef.current = false;
  }
}, []);

  const renderMyBids = useCallback(
    (props) => <MyBidsScreen {...props} user={user} />,
    [user]
  );

  const renderPassbook = useCallback(
    (props) => <PassbookScreen {...props} user={user} />,
    [user]
  );

  const renderDashboard = useCallback(
    (props) => <DashboardScreen {...props} user={user} onLogout={onLogout} />,
    [user, onLogout]
  );

  const renderFunds = useCallback(
    (props) => <FundsScreen {...props} user={user} />,
    [user]
  );

  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#6a0dad",
        tabBarInactiveTintColor: "#6c757d",
        tabBarStyle: {
          backgroundColor: "#ffffff",
          height: 70,
          paddingBottom: 10,
          paddingTop: 10,
          borderTopWidth: 0,
          elevation: 10,
          shadowColor: "#000",
          shadowOpacity: 0.1,
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          marginTop: 4,
        },
      }}
    >
      <Tab.Screen
        name="My Bids"
        children={renderMyBids}
        options={{
          headerShown: true,
          title: "My Bids",
          tabBarIcon: ({ color }) => <BookText color={color} size={24} />,
        }}
      />

      <Tab.Screen
        name="Passbook"
        children={renderPassbook}
        options={{
          headerShown: true,
          title: "Passbook",
          tabBarIcon: ({ color }) => <ActivitySquare color={color} size={24} />,
        }}
      />

      <Tab.Screen
        name="Home"
        children={renderDashboard}
        options={{
          tabBarIcon: ({ color }) => <Home color={color} size={28} />,
        }}
      />

      <Tab.Screen
        name="Funds"
        children={renderFunds}
        options={{
          headerShown: true,
          title: "Manage Funds",
          tabBarIcon: ({ color }) => (
            <CircleDollarSign color={color} size={24} />
          ),
        }}
      />

      <Tab.Screen
        name="Support"
        component={DummySupportScreen}
        options={{
          tabBarIcon: () => <MessageCircle color="#25D366" size={28} />,
          tabBarLabel: "Support",
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            openWhatsApp();
          },
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});