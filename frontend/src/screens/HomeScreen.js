import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
    View, Text, TouchableOpacity, StyleSheet, Dimensions, 
    Animated, StatusBar, Platform, ScrollView, Alert, UIManager, ActivityIndicator, Modal
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { WebView } from 'react-native-webview'; 
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location'; 
import { supabase } from '../lib/supabase';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width, height } = Dimensions.get('window');
const TOP_PADDING = Platform.OS === 'ios' ? 50 : (StatusBar.currentHeight || 24) + 10;

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93', input: '#F1F3F5', primary: '#5D5FEF', border: '#E0E0E0', danger: '#FF3B30' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', input: '#1F1F2E', primary: '#5D5FEF', border: '#232333', danger: '#FF453A' }
};

const TRANSLATIONS = {
    'English': { find: 'Find', offer: 'Offer', whereTo: 'Where to?', search: 'Search Destination...', setHome: 'Set Home', setWork: 'Set Work', car: 'Car', bike: 'Bike', selectLang: 'Select Language' },
    'Hindi (हिंदी)': { find: 'खोजें', offer: 'प्रस्ताव', whereTo: 'कहाँ जाना है?', search: 'मंजिल खोजें...', setHome: 'घर सेट करें', setWork: 'कार्य सेट करें', car: 'गाड़ी', bike: 'बाइक', selectLang: 'भाषा चुनें' },
    'Kannada (ಕನ್ನಡ)': { find: 'ಹುಡುಕಿ', offer: 'ನೀಡಿ', whereTo: 'ಎಲ್ಲಿಗೆ?', search: 'ಗಮ್ಯಸ್ಥಾನ ಹುಡುಕಿ...', setHome: 'ಮನೆ ಸೇರಿಸಿ', setWork: 'ಕೆಲಸ ಸೇರಿಸಿ', car: 'ಕಾರು', bike: 'ಬೈಕ್', selectLang: 'ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ' }
};

export default function HomeScreen() {
    const navigation = useNavigation();
    const webviewRef = useRef(null); 
    
    const [myVehicles, setMyVehicles] = useState([]);
    const [isLoadingVehicles, setIsLoadingVehicles] = useState(false);
    
    const [isDark, setIsDark] = useState(true);
    const [mode, setMode] = useState('find');
    const [vehicle, setVehicle] = useState('car'); 
    const [driverVehicle, setDriverVehicle] = useState(null); 
    const [mapLoaded, setMapLoaded] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    
    const [userName, setUserName] = useState('');
    const [userInitials, setUserInitials] = useState('');
    const [sidebarVisible, setSidebarVisible] = useState(false);

    const [hasUnread, setHasUnread] = useState(false);
    
    const [appLanguage, setAppLanguage] = useState('English');
    const t = TRANSLATIONS[appLanguage] || TRANSLATIONS['English'];
    
    const [languageModalVisible, setLanguageModalVisible] = useState(false);
    const [addressModalVisible, setAddressModalVisible] = useState(false);
    const [addressType, setAddressType] = useState('home'); 

    const [savedHome, setSavedHome] = useState(null);
    const [savedWork, setSavedWork] = useState(null);

    const theme = isDark ? THEMES.dark : THEMES.light;
    
    const slideAnim = useRef(new Animated.Value(300)).current; 
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const menuHeight = useRef(new Animated.Value(50)).current; 
    const arrowRotation = useRef(new Animated.Value(0)).current;
    const contentTranslateY = useRef(new Animated.Value(-80)).current; 
    const contentScale = useRef(new Animated.Value(0.5)).current;
    const contentOpacity = useRef(new Animated.Value(0)).current;
    const sidebarAnim = useRef(new Animated.Value(-width * 0.8)).current; 
    const sidebarOverlayAnim = useRef(new Animated.Value(0)).current;

    const triggerHaptic = (style = 'light') => {
        try { 
            if (style === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch (e) {}
    };

    useFocusEffect(
        useCallback(() => {
            const fetchData = async () => {
                setIsLoadingVehicles(true);
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const fullName = user.user_metadata?.full_name || 'User';
                    setUserName(fullName.split(' ')[0]);
                    
                    const names = fullName.split(' ');
                    let initials = names[0].charAt(0).toUpperCase();
                    if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
                    setUserInitials(initials);

                    const { data: vehicleData } = await supabase
                        .from('vehicles')
                        .select('*')
                        .eq('user_id', user.id)
                        .order('created_at', { ascending: false });
                    
                    if (vehicleData) {
                        const displayList = [...vehicleData, { id: 'add', name: 'Add Car', icon: 'plus-circle-outline', plate_number: 'Register New', verification_status: 'Verified' }];
                        setMyVehicles(displayList);
                        if (!driverVehicle && vehicleData.length > 0) {
                            const firstVerified = vehicleData.find(v => v.verification_status === 'Verified');
                            if(firstVerified) setDriverVehicle(firstVerified.id);
                        }
                    }

                    const { count } = await supabase
                        .from('notifications')
                        .select('*', { count: 'exact', head: true })
                        .eq('user_id', user.id)
                        .eq('is_read', false);
                    if (count > 0) setHasUnread(true);

                    const notifChannel = supabase.channel('home_notifications')
                        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, 
                        (payload) => {
                            setHasUnread(true);
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        }).subscribe();
                }
                setIsLoadingVehicles(false);
            };
            fetchData();
        }, [driverVehicle])
    );

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true })
        ]).start();
    }, []);

    const handleLocateMe = async () => {
        triggerHaptic('medium');
        try {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Please allow location access.');
                return;
            }
            let location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            const lat = location.coords.latitude;
            const lng = location.coords.longitude;

            const jsCode = `if(window.updateUserLocation) window.updateUserLocation(${lat}, ${lng}); true;`;
            webviewRef.current?.injectJavaScript(jsCode);
        } catch (error) {
            console.log("Location Error:", error);
            Alert.alert("Error", "Could not fetch your current location.");
        }
    };

    const handleSmartLocation = (type) => {
        triggerHaptic();
        if (type === 'home') {
            if (!savedHome) { setAddressType('home'); setAddressModalVisible(true); } 
            else { navigation.navigate('FindRide', { isDarkMode: isDark, destination: savedHome }); }
        } else if (type === 'work') {
            if (!savedWork) { setAddressType('work'); setAddressModalVisible(true); } 
            else { navigation.navigate('FindRide', { isDarkMode: isDark, destination: savedWork }); }
        }
    };

    const saveAddress = () => {
        triggerHaptic('medium');
        if (addressType === 'home') setSavedHome("Current Location Saved");
        else setSavedWork("Current Location Saved");
        setAddressModalVisible(false);
    };

    const selectVehicleAndNavigate = (selectedType) => {
        triggerHaptic('medium');
        setVehicle(selectedType);
        setTimeout(() => {
            navigation.navigate('FindRide', { isDarkMode: isDark, initialFilter: selectedType === 'car' ? 'Car' : 'Bike' });
        }, 150);
    };

    const openSidebar = () => {
        triggerHaptic('light');
        setSidebarVisible(true);
        Animated.parallel([
            Animated.timing(sidebarOverlayAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
            Animated.spring(sidebarAnim, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true })
        ]).start();
    };

    const closeSidebar = () => {
        Animated.parallel([
            Animated.timing(sidebarOverlayAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
            Animated.spring(sidebarAnim, { toValue: -width * 0.8, friction: 8, useNativeDriver: true })
        ]).start(() => setSidebarVisible(false));
    };

    const toggleMenu = () => {
        triggerHaptic('medium'); 
        const isOpen = !menuOpen;
        Animated.parallel([
            Animated.spring(menuHeight, { toValue: isOpen ? 240 : 50, damping: 16, stiffness: 130, useNativeDriver: false }),
            Animated.spring(arrowRotation, { toValue: isOpen ? 1 : 0, friction: 7, useNativeDriver: true }),
            Animated.spring(contentTranslateY, { toValue: isOpen ? 0 : -80, damping: 14, stiffness: 120, delay: isOpen ? 50 : 0, useNativeDriver: true }),
            Animated.spring(contentScale, { toValue: isOpen ? 1 : 0.5, friction: 7, useNativeDriver: true }),
            Animated.timing(contentOpacity, { toValue: isOpen ? 1 : 0, duration: 250, useNativeDriver: true })
        ]).start();
        setMenuOpen(isOpen);
    };

    const rotateInterp = arrowRotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
    const switchMode = (newMode) => {
        if (mode === newMode) return;
        triggerHaptic();
        setMode(newMode);
    };

    const handleCreateRide = () => {
        const selectedCarData = myVehicles.find(v => v.id === driverVehicle);
        if (!selectedCarData || selectedCarData.id === 'add') { Alert.alert("Select a Vehicle", "Please select a verified vehicle to offer a ride."); return; }
        if (selectedCarData.verification_status !== 'Verified') { Alert.alert("Verification Pending ⏳", "Your vehicle is under review."); return; }
        navigation.navigate('OfferRideScreen', { isDarkMode: isDark, vehicleData: selectedCarData });
    };

    const premiumLeafletHtml = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
            <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
            <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
            <style>
                body, html { margin: 0; padding: 0; height: 100%; background-color: #F8F9FA; }
                #map { height: 100%; width: 100%; }
                .leaflet-control-attribution { display: none !important; }
                .pulse-container { position: relative; display: flex; justify-content: center; align-items: center; width: 40px; height: 40px; }
                .pulse-dot { position: absolute; width: 16px; height: 16px; background-color: #5D5FEF; border-radius: 50%; border: 3px solid white; z-index: 2; box-shadow: 0 2px 5px rgba(0,0,0,0.3); }
                .pulse-ring { position: absolute; width: 40px; height: 40px; background-color: rgba(93, 95, 239, 0.4); border-radius: 50%; z-index: 1; animation: pulsate 2s infinite ease-out; }
                @keyframes pulsate {
                    0% { transform: scale(0.5); opacity: 1; }
                    100% { transform: scale(2.5); opacity: 0; }
                }
            </style>
        </head>
        <body>
            <div id="map"></div>
            <script>
                document.addEventListener("contextmenu", function(e){ e.preventDefault(); }, false);
                var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([12.9141, 74.8560], 14.5);
                
                L.tileLayer('https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=RstHhZpi0iLKLHXjzBPS', {
                    maxZoom: 19
                }).addTo(map);

                var myIcon = L.divIcon({ 
                    className: 'custom-div-icon', 
                    html: "<div class='pulse-container'><div class='pulse-ring'></div><div class='pulse-dot'></div></div>", 
                    iconSize: [40, 40], 
                    iconAnchor: [20, 20] 
                });
                var userMarker = L.marker([12.9141, 74.8560], {icon: myIcon}).addTo(map);

                window.updateUserLocation = function(lat, lng) {
                    map.flyTo([lat, lng], 15, { animate: true, duration: 1.5 });
                    userMarker.setLatLng([lat, lng]);
                };
            </script>
        </body>
        </html>
    `;

    return (
        <View style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

            <View style={styles.mapContainer}>
                {!mapLoaded && <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8F9FA', zIndex: 5 }]}><ActivityIndicator size="large" color="#5D5FEF" /></View>}
                <WebView 
                    ref={webviewRef} 
                    key="map-tiler" 
                    originWhitelist={['*']} 
                    source={{ html: premiumLeafletHtml, baseUrl: '' }} 
                    style={{ flex: 1, backgroundColor: '#F8F9FA' }} 
                    onLoadEnd={() => { setMapLoaded(true); handleLocateMe(); }} 
                    scrollEnabled={false} bounces={false} overScrollMode="never" 
                />
            </View>

            <Animated.View style={styles.headerContainer} pointerEvents="box-none">
                {/* LEFT: AVATAR */}
                <TouchableOpacity style={[styles.avatarBtn, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={openSidebar}>
                    <Text style={[styles.avatarText, { color: theme.primary }]}>{userInitials || 'CR'}</Text>
                </TouchableOpacity>
                
                {/* CENTER: MODE SWITCH */}
                <View style={[styles.modeSwitch, { backgroundColor: theme.card }]}>
                    <TouchableOpacity style={[styles.switchBtn, mode === 'find' && { backgroundColor: theme.primary }]} onPress={() => switchMode('find')}>
                        <Text style={[styles.switchText, { color: mode === 'find' ? '#FFF' : theme.sub }]}>{t.find}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.switchBtn, mode === 'offer' && { backgroundColor: theme.primary }]} onPress={() => switchMode('offer')}>
                        <Text style={[styles.switchText, { color: mode === 'offer' ? '#FFF' : theme.sub }]}>{t.offer}</Text>
                    </TouchableOpacity>
                </View>

                {/* 🟢 RIGHT: BELL TOP, DYNAMIC MENU BOTTOM */}
                <View style={{ alignItems: 'flex-end', zIndex: 101 }}>
                    <TouchableOpacity 
                        style={[styles.avatarBtn, { backgroundColor: theme.card, borderColor: theme.border, marginBottom: 15 }]} 
                        onPress={() => { triggerHaptic(); setHasUnread(false); navigation.navigate('Notifications', { isDarkMode: isDark }); }}
                    >
                        <Ionicons name="notifications" size={22} color={hasUnread ? theme.primary : theme.text} />
                        {hasUnread && <View style={styles.redDot} />}
                    </TouchableOpacity>

                    <View style={styles.menuWrapper}>
                        <Animated.View style={[styles.cylindricalMenu, { height: menuHeight, backgroundColor: theme.card, borderColor: theme.border }]}>
                            <TouchableOpacity style={[styles.menuToggle, { backgroundColor: theme.card }]} activeOpacity={1} onPress={toggleMenu}>
                                <Animated.View style={{ transform: [{ rotate: rotateInterp }] }}><Ionicons name="grid-outline" size={22} color={theme.text} /></Animated.View>
                            </TouchableOpacity>
                            <Animated.View style={[styles.iconStack, { opacity: contentOpacity, transform: [{ translateY: contentTranslateY }, { scale: contentScale }] }]}>
                                <TouchableOpacity style={styles.iconItem} onPress={() => { triggerHaptic(); setIsDark(!isDark); }}><Ionicons name={isDark ? "moon" : "sunny"} size={22} color={theme.primary} /></TouchableOpacity>
                                <View style={[styles.iconDivider, { backgroundColor: theme.border }]} />
                                <TouchableOpacity style={styles.iconItem} onPress={() => { toggleMenu(); navigation.navigate('AddVehicle', { isDarkMode: isDark }); }}><Ionicons name="add-circle-outline" size={24} color={theme.primary} /></TouchableOpacity>
                                <View style={[styles.iconDivider, { backgroundColor: theme.border }]} />
                                <TouchableOpacity style={styles.iconItem} onPress={() => { toggleMenu(); navigation.navigate('ActivityScreen', { isDarkMode: isDark }); }}><Ionicons name="ticket-outline" size={22} color={theme.primary} /></TouchableOpacity>
                            </Animated.View>
                        </Animated.View>
                    </View>
                </View>
            </Animated.View>

            {/* SIDEBAR OVERLAY FIX */}
            <Animated.View style={[styles.sidebarOverlayContainer, { opacity: sidebarOverlayAnim, pointerEvents: sidebarVisible ? 'auto' : 'none' }]}>
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeSidebar} />
                
                <Animated.View style={[styles.sidebar, { backgroundColor: theme.bg, transform: [{ translateX: sidebarAnim }] }]}>
                    <View style={[styles.sidebarHeader, { borderBottomColor: theme.border }]}>
                        <View style={[styles.sidebarAvatar, { backgroundColor: theme.primary }]}>
                            <Text style={styles.sidebarAvatarText}>{userInitials}</Text>
                        </View>
                        <Text style={[styles.sidebarName, { color: theme.text }]}>{userName || 'Rider'}</Text>
                        <TouchableOpacity onPress={() => { closeSidebar(); navigation.navigate('ProfileScreen', { isDarkMode: isDark }); }}>
                            <Text style={[styles.sidebarPhone, { color: theme.primary, marginTop: 4 }]}>Edit Profile</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={{flex: 1}} showsVerticalScrollIndicator={false}>
                        <TouchableOpacity style={styles.sidebarItem}>
                            <Ionicons name="settings-outline" size={24} color={theme.text} />
                            <Text style={[styles.sidebarItemText, { color: theme.text }]}>Settings</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity style={styles.sidebarItem} onPress={() => { closeSidebar(); setTimeout(() => navigation.navigate('SafetyScreen', { isDarkMode: isDark }), 250); }}>
                            <Ionicons name="shield-checkmark-outline" size={24} color={theme.text} />
                            <Text style={[styles.sidebarItemText, { color: theme.text }]}>Safety Tools</Text>
                        </TouchableOpacity>
                        
                        <View style={[styles.sidebarDivider, { backgroundColor: theme.border }]} />
                        
                        <TouchableOpacity style={styles.sidebarItem} onPress={() => { closeSidebar(); setTimeout(() => setLanguageModalVisible(true), 250); }}>
                            <Ionicons name="language-outline" size={24} color={theme.text} />
                            <Text style={[styles.sidebarItemText, { color: theme.text }]}>Language: {appLanguage.split(' ')[0]}</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity style={styles.sidebarItem} onPress={() => { closeSidebar(); setTimeout(() => navigation.navigate('HelpScreen'), 250); }}>
                            <Ionicons name="help-buoy-outline" size={24} color={theme.text} />
                            <Text style={[styles.sidebarItemText, { color: theme.text }]}>Help & Support</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </Animated.View>
            </Animated.View>

            {/* LANGUAGE MODAL WITH TRANSLATIONS */}
            <Modal transparent visible={languageModalVisible} animationType="slide" onRequestClose={() => setLanguageModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setLanguageModalVisible(false)} />
                    <View style={[styles.modalSheet, { backgroundColor: theme.bg, maxHeight: height * 0.5 }]}>
                        <View style={styles.handleContainer}><View style={[styles.handle, { backgroundColor: theme.border }]} /></View>
                        <Text style={[styles.modalTitle, { color: theme.text }]}>{t.selectLang}</Text>
                        <ScrollView style={{marginBottom: 20}}>
                            {['English', 'Hindi (हिंदी)', 'Kannada (ಕನ್ನಡ)', 'Malayalam (മലയാളം)', 'Tamil (தமிழ்)', 'Telugu (తెలుగు)', 'Tulu (തുളു)'].map((lang, idx) => (
                                <TouchableOpacity key={idx} style={[styles.langItem, { borderBottomColor: theme.border }]} onPress={() => { 
                                    triggerHaptic(); 
                                    setAppLanguage(lang); 
                                    setLanguageModalVisible(false); 
                                }}>
                                    <Text style={[styles.langText, { color: theme.text, fontWeight: appLanguage === lang ? '800' : '500' }]}>{lang}</Text>
                                    {appLanguage === lang && <Ionicons name="checkmark-circle" size={24} color={theme.primary} />}
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* ADDRESS MODAL */}
            <Modal transparent visible={addressModalVisible} animationType="fade" onRequestClose={() => setAddressModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setAddressModalVisible(false)} />
                    <View style={[styles.modalSheet, { backgroundColor: theme.bg, paddingBottom: 40 }]}>
                        <View style={styles.handleContainer}><View style={[styles.handle, { backgroundColor: theme.border }]} /></View>
                        <Text style={[styles.modalTitle, { color: theme.text }]}>{addressType === 'home' ? t.setHome : t.setWork}</Text>
                        
                        <View style={[styles.mapPlaceholder, { backgroundColor: theme.input, borderColor: theme.border }]}>
                            <Ionicons name="location" size={40} color={theme.primary} />
                            <Text style={{color: theme.sub, marginTop: 10, fontWeight: '600'}}>Drag map to set pin</Text>
                        </View>

                        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.primary }]} onPress={saveAddress}>
                            <Text style={styles.saveBtnText}>Save Address</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Animated.View style={[styles.bottomSheet, { backgroundColor: theme.card, borderColor: theme.border, transform: [{ translateY: slideAnim }] }]}>
                
                <View style={[styles.floatingLayer, { top: -70 }]} pointerEvents="box-none">
                    <TouchableOpacity style={[styles.floatBtn, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={handleLocateMe}>
                        <Ionicons name="locate" size={22} color={theme.primary} />
                    </TouchableOpacity>
                </View>
                
                <View style={styles.handleContainer}><View style={[styles.handle, { backgroundColor: theme.sub }]} /></View>

                {mode === 'find' ? (
                    <View style={{flex: 1}}>
                        
                        {/* CAR/BIKE PILL */}
                        <View style={[styles.vehiclePillContainer, { backgroundColor: theme.input }]}>
                            <TouchableOpacity style={[styles.vehiclePill, vehicle === 'car' && { backgroundColor: theme.primary, shadowColor: theme.primary, elevation: 4 }]} onPress={() => selectVehicleAndNavigate('car')}>
                                <Ionicons name="car-sport" size={18} color={vehicle === 'car' ? '#FFF' : theme.sub} />
                                <Text style={[styles.vehiclePillText, { color: vehicle === 'car' ? '#FFF' : theme.sub }]}>{t.car}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.vehiclePill, vehicle === 'bike' && { backgroundColor: theme.primary, shadowColor: theme.primary, elevation: 4 }]} onPress={() => selectVehicleAndNavigate('bike')}>
                                <Ionicons name="bicycle" size={18} color={vehicle === 'bike' ? '#FFF' : theme.sub} />
                                <Text style={[styles.vehiclePillText, { color: vehicle === 'bike' ? '#FFF' : theme.sub }]}>{t.bike}</Text>
                            </TouchableOpacity>
                        </View>

                        <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 15 }]}>{t.whereTo}</Text>
                        <TouchableOpacity style={[styles.searchBox, { backgroundColor: theme.input }]} onPress={() => { triggerHaptic(); navigation.navigate('FindRide', { isDarkMode: isDark }); }}>
                            <Ionicons name="search" size={20} color={theme.primary} />
                            <Text style={[styles.placeholder, { color: theme.sub }]}>{t.search}</Text>
                        </TouchableOpacity>

                        <View style={styles.savedLocationsRow}>
                            <TouchableOpacity style={[styles.savedBtn, { backgroundColor: theme.input }]} onPress={() => handleSmartLocation('home')}>
                                <View style={[styles.savedIcon, { backgroundColor: savedHome ? 'rgba(0, 200, 83, 0.1)' : 'rgba(142, 142, 147, 0.1)' }]}>
                                    <Ionicons name="home" size={18} color={savedHome ? '#00C853' : theme.sub} />
                                </View>
                                <Text style={[styles.savedText, { color: theme.text }]}>{savedHome ? 'Home' : t.setHome}</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={[styles.savedBtn, { backgroundColor: theme.input }]} onPress={() => handleSmartLocation('work')}>
                                <View style={[styles.savedIcon, { backgroundColor: savedWork ? 'rgba(33, 150, 243, 0.1)' : 'rgba(142, 142, 147, 0.1)' }]}>
                                    <Ionicons name="briefcase" size={18} color={savedWork ? '#2196F3' : theme.sub} />
                                </View>
                                <Text style={[styles.savedText, { color: theme.text }]}>{savedWork ? 'Work' : t.setWork}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : (
                    <View style={{flex: 1}}>
                        <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingHorizontal:25, marginTop: 10}}>
                            <Text style={[styles.sectionTitle, { color: theme.text, marginLeft: 0 }]}>Select Vehicle</Text>
                            <Text style={{color: theme.primary, fontSize:12, fontWeight:'700'}}>Manage</Text>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 20, marginTop: 15 }} contentContainerStyle={{paddingLeft: 20}}>
                            {isLoadingVehicles ? (
                                <ActivityIndicator color={theme.primary} style={{marginLeft: 20}} />
                            ) : (
                                myVehicles.map((v) => {
                                    const isAdd = v.id === 'add';
                                    const isSelected = driverVehicle === v.id;
                                    const iconName = isAdd ? 'plus-circle-outline' : (v.type === 'Bike' ? 'motorbike' : 'car-hatchback');
                                    const isVerified = v.verification_status === 'Verified';

                                    return (
                                        <TouchableOpacity 
                                            key={v.id}
                                            style={[styles.driverCard, { backgroundColor: isSelected ? theme.primary : theme.input, borderColor: theme.border }]}
                                            onPress={() => {
                                                if (isAdd) { navigation.navigate('AddVehicle', { isDarkMode: isDark }); } 
                                                else { triggerHaptic(); setDriverVehicle(v.id); }
                                            }}
                                        >
                                            <View style={{flexDirection:'row', justifyContent:'space-between'}}>
                                                <MaterialCommunityIcons name={iconName} size={28} color={isSelected ? '#FFF' : theme.text} />
                                                {!isAdd && !isVerified && <Ionicons name="time" size={18} color={isSelected ? '#FFD700' : 'orange'} />}
                                                {!isAdd && isVerified && isSelected && <Ionicons name="checkmark-circle" size={18} color="white" />}
                                            </View>
                                            <View>
                                                <Text style={[styles.vName, { color: isSelected ? '#FFF' : theme.text }]}>{isAdd ? v.name : v.model}</Text>
                                                <Text style={[styles.vPlate, { color: isSelected ? 'rgba(255,255,255,0.7)' : theme.sub }]}>{isAdd ? v.plate_number : v.plate_number}</Text>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </ScrollView>

                        <TouchableOpacity style={[styles.publishBtn, { backgroundColor: theme.text }]} onPress={handleCreateRide}>
                            <Text style={[styles.publishText, { color: theme.bg }]}>Create a Ride</Text>
                            <Ionicons name="arrow-forward" size={20} color={theme.bg} />
                        </TouchableOpacity>
                    </View>
                )}

                <View style={[styles.bottomNav, { borderTopColor: theme.border }]}>
                    <NavIcon icon="home" label="Home" active theme={theme} onPress={triggerHaptic} />
                    <NavIcon icon="time-outline" label="Activity" theme={theme} onPress={() => { triggerHaptic(); navigation.navigate('ActivityScreen', { isDarkMode: isDark }); }} />
                    <NavIcon icon="wallet-outline" label="Wallet" theme={theme} onPress={() => { triggerHaptic(); navigation.navigate('WalletScreen', { isDarkMode: isDark }); }} />
                    <NavIcon icon="person-outline" label="Profile" theme={theme} onPress={() => { triggerHaptic(); navigation.navigate('ProfileScreen', { isDarkMode: isDark }); }} />
                </View>
            </Animated.View>
        </View>
    );
}

const NavIcon = ({ icon, label, active, theme, onPress }) => (
    <TouchableOpacity style={styles.navItem} onPress={onPress}>
        <Ionicons name={icon} size={24} color={active ? theme.primary : theme.sub} />
        <Text style={[styles.navLabel, { color: active ? theme.primary : theme.sub }]}>{label}</Text>
        {active ? <View style={[styles.activeDot, { backgroundColor: theme.primary }]} /> : null}
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    mapContainer: { ...StyleSheet.absoluteFillObject, height: height * 0.75 },
    floatingLayer: { position: 'absolute', right: 20, zIndex: 50, alignItems: 'center' },
    floatBtn: { width: 45, height: 45, borderRadius: 25, borderWidth: 1, justifyContent: 'center', alignItems: 'center', elevation: 15, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 25, shadowOffset: { width: 0, height: 10 } },
    
    // 🟢 UPDATED HEADER CONTAINER (Aligns Top perfectly)
    headerContainer: { position: 'absolute', top: TOP_PADDING, width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, zIndex: 100 },
    
    avatarBtn: { width: 45, height: 45, borderRadius: 25, justifyContent: 'center', alignItems: 'center', elevation: 15, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 25, shadowOffset: { width: 0, height: 10 }, borderWidth: 0.5 },
    avatarText: { fontSize: 16, fontWeight: '800' },
    
    // 🟢 RED DOT FOR NOTIFICATIONS
    redDot: { position: 'absolute', top: 10, right: 12, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF3B30', borderWidth: 2, borderColor: 'white' },
    
    modeSwitch: { flexDirection: 'row', height: 45, borderRadius: 25, padding: 4, width: 160, elevation: 15, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 25, shadowOffset: { width: 0, height: 10 }, justifyContent: 'space-between', marginHorizontal: 10 },
    switchBtn: { flex: 1, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    switchText: { fontSize: 13, fontWeight: '700' },
    menuWrapper: { alignItems: 'flex-end', zIndex: 101 },
    cylindricalMenu: { width: 50, borderRadius: 25, borderWidth: 0.5, elevation: 15, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 10 }, shadowRadius: 25, overflow: 'hidden', alignItems: 'center' },
    menuToggle: { width: 50, height: 50, justifyContent: 'center', alignItems: 'center', position: 'absolute', top: 0, zIndex: 200 },
    iconStack: { marginTop: 50, alignItems: 'center', width: '100%', paddingBottom: 15 },
    iconItem: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', marginVertical: 4 },
    iconDivider: { width: 20, height: 1, marginVertical: 4, opacity: 0.2 },
    
    sidebarOverlayContainer: { ...StyleSheet.absoluteFillObject, zIndex: 1000, elevation: 1000 },
    sidebarOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
    sidebar: { width: width * 0.75, height: '100%', position: 'absolute', left: 0, top: 0, paddingTop: TOP_PADDING, elevation: 20, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 30 },
    sidebarHeader: { paddingHorizontal: 25, paddingBottom: 25, borderBottomWidth: 1, marginBottom: 15 },
    sidebarAvatar: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
    sidebarAvatarText: { color: 'white', fontSize: 24, fontWeight: 'bold' },
    sidebarName: { fontSize: 22, fontWeight: '800', marginBottom: 4 },
    sidebarPhone: { fontSize: 14, fontWeight: '500' },
    sidebarItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18, paddingHorizontal: 25 },
    sidebarItemText: { fontSize: 16, fontWeight: '600', marginLeft: 15 },
    sidebarDivider: { height: 1, marginVertical: 10, opacity: 0.5 },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalSheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingBottom: 20, maxHeight: height * 0.7 },
    modalTitle: { fontSize: 22, fontWeight: '800', paddingHorizontal: 25, marginBottom: 20 },
    langItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 18, paddingHorizontal: 25, borderBottomWidth: StyleSheet.hairlineWidth },
    langText: { fontSize: 16 },
    
    mapPlaceholder: { height: 150, marginHorizontal: 25, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    saveBtn: { marginHorizontal: 25, padding: 16, borderRadius: 16, alignItems: 'center' },
    saveBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },

    bottomSheet: { position: 'absolute', bottom: 0, width: '100%', borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: 1, borderBottomWidth: 0, paddingTop: 10, elevation: 40, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 30, shadowOffset: { width: 0, height: -10 }, zIndex: 30, paddingBottom: 20, flexShrink: 1, height: height * 0.45 },
    handleContainer: { alignItems: 'center', marginBottom: 10, marginTop: 5 },
    handle: { width: 40, height: 4, borderRadius: 2, opacity: 0.3 },

    vehiclePillContainer: { flexDirection: 'row', marginHorizontal: 25, borderRadius: 20, padding: 4, marginBottom: 15 },
    vehiclePill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 16 },
    vehiclePillText: { marginLeft: 6, fontWeight: '700', fontSize: 14 },

    searchBox: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 25, padding: 15, borderRadius: 16, marginBottom: 15 },
    placeholder: { marginLeft: 10, fontSize: 16, fontWeight: '500' },
    
    savedLocationsRow: { flexDirection: 'row', paddingHorizontal: 25, justifyContent: 'space-between', marginBottom: 20 },
    savedBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 14, marginHorizontal: 5 },
    savedIcon: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
    savedText: { fontSize: 14, fontWeight: '700' },

    divider: { height: 1, marginHorizontal: 25, marginBottom: 15, opacity: 0.5 },

    recentItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
    recentIconBox: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
    recentTextBox: { flex: 1, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(150,150,150,0.1)', paddingBottom: 15 },
    recentAddress: { fontSize: 16, fontWeight: '600', marginBottom: 3 },
    recentSub: { fontSize: 12 },

    sectionTitle: { fontSize: 20, fontWeight: '800', marginLeft: 25 },
    driverCard: { width: 120, height: 110, borderRadius: 18, padding: 12, marginRight: 10, justifyContent: 'space-between', borderWidth: 1 },
    vName: { fontSize: 13, fontWeight: '700', marginTop: 5 },
    vPlate: { fontSize: 10 },
    publishBtn: { flexDirection: 'row', marginHorizontal: 25, padding: 16, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginBottom: 20, marginTop: 'auto' },
    publishText: { fontWeight: '700', fontSize: 16, marginRight: 8 },
    
    bottomNav: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 35, paddingBottom: 15, paddingTop: 15, borderTopWidth: 1 },
    navItem: { alignItems: 'center' },
    navLabel: { fontSize: 10, marginTop: 4, fontWeight: '600' },
    activeDot: { width: 4, height: 4, borderRadius: 2, marginTop: 4 }
});