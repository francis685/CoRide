import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TouchableOpacity, StyleSheet, Dimensions, 
    Image, Animated, SafeAreaView, Easing, StatusBar 
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import * as Haptics from 'expo-haptics';

const THEMES = {
    light: {
        bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93',
        primary: '#1A1A2E', border: '#E0E0E0', success: '#00C853',
        surface: '#F5F7FA', shadow: '#000', badge: '#F2F2F5',
        payIcon: '#5D5FEF'
    },
    dark: {
        bg: '#050511', card: '#1C1C2E', text: '#FFFFFF', sub: '#8E8E93',
        primary: '#FFFFFF', border: '#2C2C3E', success: '#00E676',
        surface: '#252540', shadow: '#000', badge: '#252540',
        payIcon: '#BB86FC'
    }
};

const DRIVER_DATA = {
    name: 'Ramesh Shetty',
    car: 'White Swift Dzire',
    plate: 'KA-19-MG-4502',
    rating: '4.8',
    image: 'https://randomuser.me/api/portraits/men/32.jpg'
};

export default function DriverScreen({ route }) {
    const navigation = useNavigation();
    const { isDarkMode = true, vehicleType = 'car', paymentMethod = 'cash' } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [status, setStatus] = useState('searching'); 
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const sheetAnim = useRef(new Animated.Value(300)).current;
    const progressAnim = useRef(new Animated.Value(0)).current;

    // 🟢 DETERMINE ICON & POOLING
    let iconName = 'car-hatchback';
    let iconColor = '#2EC4B6';
    let poolText = '2 others pooling';

    if (vehicleType === 'bike') {
        iconName = 'motorbike';
        iconColor = '#FF9F1C';
        poolText = 'No pooling';
    } else if (vehicleType === 'sedan') {
        iconName = 'car'; // Valid MaterialCommunityIcon
        iconColor = '#5D5FEF';
        poolText = '1 other pooling';
    }

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.5, duration: 1500, easing: Easing.out(Easing.ease), useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 1500, easing: Easing.in(Easing.ease), useNativeDriver: true })
            ])
        ).start();

        setTimeout(() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setStatus('found');
            Animated.spring(sheetAnim, { toValue: 0, friction: 6, useNativeDriver: true }).start();
            Animated.timing(progressAnim, { toValue: 1, duration: 8000, useNativeDriver: false }).start();
        }, 3000);
    }, []);

    const handleBack = () => {
        navigation.navigate('Home', { isDarkModePref: isDarkMode });
    };

    const generateMapHtml = () => {
        const tileLayer = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
                <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
                <style>
                    body { margin: 0; background-color: #ffffff !important; }
                    #map { width: 100%; height: 100vh; }
                    .leaflet-control-container .leaflet-routing-container-hide { display: none; }
                    
                    /* 🟢 NEON BLUE DRIVER ARROW (Visible in Dark Mode) */
                    .driver-arrow {
                        width: 0; height: 0; 
                        border-left: 10px solid transparent;
                        border-right: 10px solid transparent;
                        border-bottom: 20px solid #2196F3; /* Neon Blue */
                        filter: drop-shadow(0 0 5px #2196F3);
                    }
                    .user-dot {
                        background: #5D5FEF; width: 14px; height: 14px; border-radius: 50%;
                        border: 3px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3);
                    }
                </style>
            </head>
            <body>
                <div id="map"></div>
                <script>
                    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([12.9141, 74.8560], 16);
                    L.tileLayer('${tileLayer}', { maxZoom: 19 }).addTo(map);
                    
                    var driverIcon = L.divIcon({className: 'custom-driver', html: "<div class='driver-arrow'></div>", iconSize: [20, 20], iconAnchor: [10, 10]});
                    L.marker([12.9141, 74.8560], {icon: driverIcon}).addTo(map);

                    var userIcon = L.divIcon({className: 'user-dot', iconSize: [14, 14], iconAnchor: [7, 7]});
                    L.marker([12.9100, 74.8500], {icon: userIcon}).addTo(map);

                    var group = new L.featureGroup([L.marker([12.9141, 74.8560]), L.marker([12.9100, 74.8500])]);
                    map.fitBounds(group.getBounds(), {padding: [80, 80]});
                </script>
            </body>
            </html>
        `;
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle="dark-content" />

            <View style={styles.header}>
                <TouchableOpacity onPress={handleBack} style={[styles.closeBtn, { backgroundColor: theme.card }]}>
                    <Ionicons name="close" size={24} color={theme.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>
                    {status === 'searching' ? 'CONNECTING...' : 'DRIVER FOUND'}
                </Text>
            </View>

            <View style={styles.centerArea}>
                {status === 'searching' ? (
                    <View style={styles.radarContainer}>
                        <Animated.View style={[styles.ripple, { borderColor: theme.primary, transform: [{ scale: pulseAnim }], opacity: 0.1 }]} />
                        <Animated.View style={[styles.ripple, { borderColor: theme.primary, width: 250, height: 250, transform: [{ scale: pulseAnim }], opacity: 0.05 }]} />
                        <View style={[styles.centerIcon, { backgroundColor: theme.card, shadowColor: theme.primary }]}>
                            <Ionicons name="search" size={30} color={theme.primary} />
                        </View>
                        <Text style={[styles.radarText, { color: theme.sub }]}>Checking availability...</Text>
                    </View>
                ) : (
                    <View style={styles.mapContainer}>
                        <WebView source={{ html: generateMapHtml(), baseUrl: '' }} style={{ flex: 1 }} androidLayerType="hardware" />
                    </View>
                )}
            </View>

            <Animated.View style={[styles.floatingCard, { backgroundColor: theme.card, transform: [{ translateY: sheetAnim }], shadowColor: theme.shadow }]}>
                
                {/* OTP ROW */}
                <View style={styles.otpRow}>
                    <View style={[styles.etaBadge, { backgroundColor: theme.primary }]}>
                        <Text style={[styles.etaText, { color: theme.bg }]}>ARRIVING IN 2 MINS</Text>
                    </View>
                    <View style={styles.otpBox}>
                        <Text style={{fontSize: 10, color: theme.sub}}>START CODE</Text>
                        <Text style={{fontSize: 16, fontWeight: '700', color: theme.text}}>4892</Text>
                    </View>
                </View>

                {/* DRIVER ROW */}
                <View style={styles.driverRow}>
                    <Image source={{ uri: DRIVER_DATA.image }} style={styles.driverPic} />
                    
                    <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.driverName, { color: theme.text }]}>{DRIVER_DATA.name}</Text>
                        <Text style={[styles.carName, { color: theme.sub }]}>{vehicleType === 'bike' ? 'Yamaha FZ' : DRIVER_DATA.car}</Text>
                        <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 4}}>
                             <Ionicons name="star" size={12} color="#FFD700" />
                             <Text style={{fontSize: 12, fontWeight: '700', color: theme.text, marginLeft: 4}}>{DRIVER_DATA.rating}</Text>
                             <Text style={{fontSize: 12, color: theme.sub, marginLeft: 6}}>• {DRIVER_DATA.plate}</Text>
                        </View>
                    </View>
                    
                    {/* VECTOR ICON */}
                    <MaterialCommunityIcons name={iconName} size={50} color={iconColor} />
                </View>

                {/* 🟢 UPDATED PAYMENT INFO */}
                <View style={styles.infoRow}>
                    <View style={styles.infoItem}>
                        <Ionicons name="people-outline" size={16} color={theme.sub} />
                        <Text style={{fontSize: 12, color: theme.sub, marginLeft: 5}}>{poolText}</Text>
                    </View>
                    
                    {/* PAY AT DROP LOGIC */}
                    <View style={styles.infoItem}>
                        {paymentMethod === 'online' ? (
                            <>
                                <MaterialCommunityIcons name="cellphone-nfc" size={16} color={theme.text} />
                                <Text style={{fontSize: 12, color: theme.text, marginLeft: 5, fontWeight: '600'}}>UPI / GPay (At Drop)</Text>
                            </>
                        ) : (
                            <>
                                <Ionicons name="cash-outline" size={16} color={theme.sub} />
                                <Text style={{fontSize: 12, color: theme.sub, marginLeft: 5}}>Cash (At Drop)</Text>
                            </>
                        )}
                    </View>
                </View>

                {/* ACTION BUTTONS */}
                <View style={styles.actionRow}>
                    <TouchableOpacity style={[styles.proActionBtn, { backgroundColor: theme.badge, flex: 1 }]}>
                        <Ionicons name="call" size={20} color={theme.text} />
                        <Text style={[styles.proActionText, { color: theme.text }]}>Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.proActionBtn, { backgroundColor: theme.badge, flex: 1, marginHorizontal: 10 }]}>
                        <Ionicons name="chatbubble" size={20} color={theme.text} />
                        <Text style={[styles.proActionText, { color: theme.text }]}>Chat</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.proActionBtn, { backgroundColor: '#FFEBEE', flex: 1 }]} onPress={handleBack}>
                        <Ionicons name="close" size={20} color="#D32F2F" />
                        <Text style={[styles.proActionText, { color: '#D32F2F' }]}>Cancel</Text>
                    </TouchableOpacity>
                </View>

                <View style={[styles.progressBarBg, { backgroundColor: theme.border }]}>
                    <Animated.View style={[styles.progressBarFill, { backgroundColor: theme.success, width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
                </View>

            </Animated.View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { position: 'absolute', top: 50, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
    closeBtn: { position: 'absolute', left: 20, padding: 10, borderRadius: 25, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 5, elevation: 5 },
    headerTitle: { fontSize: 16, fontWeight: '700', letterSpacing: 1 },
    centerArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    radarContainer: { alignItems: 'center', justifyContent: 'center' },
    ripple: { position: 'absolute', width: 180, height: 180, borderRadius: 100, borderWidth: 2 },
    centerIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
    radarText: { marginTop: 120, fontSize: 14, fontWeight: '600', letterSpacing: 0.5 },
    mapContainer: { width: '100%', height: '100%', overflow: 'hidden' },
    
    floatingCard: { 
        position: 'absolute', bottom: 30, left: 20, right: 20, 
        borderRadius: 24, padding: 20, paddingBottom: 25,
        shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.15, shadowRadius: 20, elevation: 10
    },
    
    otpRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    etaBadge: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 12 },
    etaText: { fontWeight: '800', fontSize: 11 },
    otpBox: { alignItems: 'flex-end' },

    driverRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    driverPic: { width: 56, height: 56, borderRadius: 28 },
    driverName: { fontSize: 17, fontWeight: '700', marginBottom: 2 },
    carName: { fontSize: 13, opacity: 0.8 },
    
    infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, paddingHorizontal: 10 },
    infoItem: { flexDirection: 'row', alignItems: 'center' },

    actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
    proActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 16 },
    proActionText: { fontSize: 14, fontWeight: '600', marginLeft: 6 },
    
    progressBarBg: { height: 4, borderRadius: 2, marginTop: 5, overflow: 'hidden', opacity: 0.3 },
    progressBarFill: { height: '100%', borderRadius: 2 }
});