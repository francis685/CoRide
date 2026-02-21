import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, Animated, Easing, Dimensions, StatusBar as RNStatusBar 
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { supabase } from './src/lib/supabase';

// 🟢 ALL YOUR APP SCREENS
import LoginScreen from './src/screens/LoginScreen'; 
import HomeScreen from './src/screens/HomeScreen';
import AddVehicleScreen from './src/screens/AddVehicleScreen';
import FindRideScreen from './src/screens/FindRideScreen'; 
import DriverScreen from './src/screens/DriverScreen';
import OfferRideScreen from './src/screens/OfferRideScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import ActivityScreen from './src/screens/ActivityScreen'; 

// 🟢 PREMIUM FEATURES & MODALS
import TermsPrivacyScreen from './src/screens/TermsPrivacyScreen';
import HelpSupportScreen from './src/screens/HelpSupportScreen';
import SafetyScreen from './src/screens/SafetyScreen'; 
import WalletScreen from './src/screens/WalletScreen';          
import MyVehiclesScreen from './src/screens/MyVehiclesScreen';  
import ChatScreen from './src/screens/ChatScreen';
import NotificationsScreen from './src/screens/NotificationsScreen'; // 🟢 ADDED NOTIFICATIONS

const Stack = createStackNavigator();
const { width } = Dimensions.get('window');

export default function App() {
  const [isAppReady, setIsAppReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState('Login');

  const dot1X = useRef(new Animated.Value(-width / 2)).current; 
  const dot2X = useRef(new Animated.Value(width / 2)).current;  
  const dotsOpacity = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0)).current;
  const rippleOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.5)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const spinValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const checkUserSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) setInitialRoute('Home');
        else setInitialRoute('Login');
      } catch (error) { console.error("Session check failed:", error); }
    };

    checkUserSession();

    Animated.parallel([
      Animated.timing(dot1X, { toValue: -15, duration: 600, easing: Easing.out(Easing.exp), useNativeDriver: true }),
      Animated.timing(dot2X, { toValue: 15, duration: 600, easing: Easing.out(Easing.exp), useNativeDriver: true }),
    ]).start(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      dotsOpacity.setValue(0);
      
      Animated.parallel([
        Animated.timing(rippleScale, { toValue: 8, duration: 600, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(rippleOpacity, { toValue: 0, duration: 600, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 4, tension: 50, useNativeDriver: true }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();

      Animated.loop(
        Animated.timing(spinValue, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true })
      ).start();

      setTimeout(() => { setIsAppReady(true); }, 1800);
    });
  }, []);

  const spin = spinValue.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  if (!isAppReady) {
    return (
      <View style={styles.splashContainer}>
        <RNStatusBar barStyle="light-content" backgroundColor="#050511" />
        <Animated.View style={[styles.dotsContainer, { opacity: dotsOpacity }]}>
          <Animated.View style={[styles.dot, { backgroundColor: '#5D5FEF', transform: [{ translateX: dot1X }] }]} />
          <Animated.View style={[styles.dot, { backgroundColor: '#00E676', transform: [{ translateX: dot2X }] }]} />
        </Animated.View>
        <Animated.View style={[styles.ripple, { opacity: rippleOpacity, transform: [{ scale: rippleScale }] }]} />
        <Animated.View style={[styles.finalLogoLayer, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
          <View style={styles.logoWrapper}>
            <Animated.View style={[styles.spinnerRing, { transform: [{ rotate: spin }] }]} />
            <View style={styles.logoCircle}><Ionicons name="car-sport" size={45} color="#FFFFFF" /></View>
          </View>
          <Text style={styles.splashText}>CoRide</Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="auto" />
      <Stack.Navigator 
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false, animationEnabled: true,
          cardStyleInterpolator: ({ current: { progress } }) => ({ cardStyle: { opacity: progress } }),
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
        <Stack.Screen name="FindRide" component={FindRideScreen} />
        <Stack.Screen name="DriverScreen" component={DriverScreen} />
        <Stack.Screen name="OfferRideScreen" component={OfferRideScreen} />
        <Stack.Screen name="ProfileScreen" component={ProfileScreen} />
        <Stack.Screen name="ActivityScreen" component={ActivityScreen} />
        
        <Stack.Screen name="TermsPrivacy" component={TermsPrivacyScreen} />
        <Stack.Screen name="HelpScreen" component={HelpSupportScreen} /> 
        <Stack.Screen name="SafetyScreen" component={SafetyScreen} /> 
        <Stack.Screen name="WalletScreen" component={WalletScreen} />
        <Stack.Screen name="MyVehiclesScreen" component={MyVehiclesScreen} />
        <Stack.Screen name="ChatScreen" component={ChatScreen} /> 
        <Stack.Screen name="Notifications" component={NotificationsScreen} /> 
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splashContainer: { flex: 1, backgroundColor: '#050511', justifyContent: 'center', alignItems: 'center' },
  dotsContainer: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  dot: { width: 20, height: 20, borderRadius: 10, position: 'absolute' },
  ripple: { position: 'absolute', width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(93, 95, 239, 0.4)', zIndex: 5 },
  finalLogoLayer: { alignItems: 'center', justifyContent: 'center', zIndex: 20 },
  logoWrapper: { width: 120, height: 120, justifyContent: 'center', alignItems: 'center' },
  spinnerRing: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: 'transparent', borderTopColor: '#5D5FEF', borderRightColor: '#00E676' },
  logoCircle: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#5D5FEF', justifyContent: 'center', alignItems: 'center', shadowColor: '#5D5FEF', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.8, shadowRadius: 20, elevation: 15 },
  splashText: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginTop: 15, letterSpacing: 2 }
});