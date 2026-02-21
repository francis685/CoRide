import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TouchableOpacity, StyleSheet, Dimensions, 
    TextInput, ScrollView, Animated, ActivityIndicator, Keyboard, FlatList, StatusBar, Modal
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const THEMES = {
    light: { 
        bg: '#FFFFFF', text: '#1A1A2E', card: '#FFFFFF', sub: '#8E8E93', 
        border: '#E0E0E0', input: '#F5F5F9', placeholder: '#A0A0B0',
        sheet: '#FFFFFF', shadow: '#000', price: '#1A1A2E',
        activeBorder: '#000000', selectedBg: '#F8F8F8', accent: '#5D5FEF'
    },
    dark: { 
        bg: '#050511', text: '#FFFFFF', card: '#1C1C2E', sub: '#8E8E93', 
        border: '#2C2C3E', input: '#1C1C2E', placeholder: '#666',
        sheet: '#1C1C2E', shadow: '#000', price: '#FFFFFF',
        activeBorder: '#FFFFFF', selectedBg: '#252540', accent: '#5D5FEF'
    }
};

const FUEL_PRICE = 102; 

// 🟢 PROFESSIONAL VECTOR ICONS (No Broken Images)
const POOL_OPTIONS = [
    { 
        id: 'bike', name: 'Moto', desc: 'Fastest', 
        icon: 'motorbike', iconColor: '#FF9F1C', // Orange
        mileage: 45, seats: 1 
    },
    { 
        id: 'hatch', name: 'Economy', desc: 'Affordable', 
        icon: 'car-hatchback', iconColor: '#2EC4B6', // Teal
        mileage: 18, seats: 3 
    },
    { 
        id: 'sedan', name: 'Comfort', desc: 'Spacious', 
        icon: 'car', iconColor: '#5D5FEF', // Purple
        mileage: 14, seats: 3 
    }
];

export default function RideRequestScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const params = route.params || {};
    const isDarkMode = params.isDarkMode !== undefined ? params.isDarkMode : true;
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [step, setStep] = useState(1);
    const [destination, setDestination] = useState('');
    const [suggestions, setSuggestions] = useState([]); 
    const [loading, setLoading] = useState(false);
    const [routeData, setRouteData] = useState(null);
    const [selectedPool, setSelectedPool] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState('cash'); 
    const [isPublishing, setIsPublishing] = useState(false); // 🟢 Animation State
    
    const bottomSheetAnim = useRef(new Animated.Value(300)).current;

    const fetchSuggestions = async (query) => {
        setDestination(query);
        if (query.length < 3) { setSuggestions([]); return; }
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&countrycodes=in&limit=5`);
            const data = await response.json();
            setSuggestions(data);
        } catch (error) { console.log("Error fetching suggestions"); }
    };

    const selectPlace = (place) => {
        Keyboard.dismiss();
        setDestination(place.display_name.split(',')[0]); 
        setSuggestions([]); 
        const endCoords = [parseFloat(place.lat), parseFloat(place.lon)];
        calculateRoute(endCoords);
    };

    const calculateRoute = async (endCoords) => {
        setLoading(true);
        try {
            const startStr = `74.8560,12.9141`; 
            const endStr = `${endCoords[1]},${endCoords[0]}`;
            const response = await fetch(`http://router.project-osrm.org/route/v1/driving/${startStr};${endStr}?overview=full&geometries=geojson`);
            const data = await response.json();
            if (data.routes && data.routes.length > 0) {
                const routeItem = data.routes[0];
                setRouteData({
                    distanceKm: (routeItem.distance / 1000).toFixed(1),
                    durationMin: (routeItem.duration / 60).toFixed(0),
                    geometry: routeItem.geometry,
                    endCoords: endCoords
                });
                setStep(2);
            }
        } catch (error) { } finally { setLoading(false); }
    };

    useEffect(() => {
        if (step === 2) {
            Animated.spring(bottomSheetAnim, { toValue: 0, useNativeDriver: true }).start();
        }
    }, [step]);

    const getPrice = (pool) => {
        if (!routeData) return 0;
        const litersNeeded = routeData.distanceKm / pool.mileage;
        const totalCost = litersNeeded * FUEL_PRICE;
        const costPerPerson = totalCost / (pool.seats + 1);
        return Math.round(costPerPerson);
    };

    const handleConfirm = () => {
        if (!selectedPool) return;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        
        // 🟢 SHOW "PUBLISHING RIDE" ANIMATION
        setIsPublishing(true);
        
        setTimeout(() => {
            setIsPublishing(false);
            // Navigate to Driver Screen with payment & vehicle data
            navigation.navigate('DriverScreen', { 
                isDarkMode, 
                vehicleType: selectedPool,
                paymentMethod: paymentMethod 
            });
        }, 2500); // 2.5 seconds delay
    };

    const generateMapHtml = () => {
        const routeGeoJson = routeData ? JSON.stringify(routeData.geometry) : 'null';
        const destLat = routeData ? routeData.endCoords[0] : 0;
        const destLon = routeData ? routeData.endCoords[1] : 0;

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
                    .user-location {
                        background-color: #5D5FEF; border: 3px solid white;
                        width: 16px; height: 16px; border-radius: 50%;
                        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
                    }
                    .dest-marker {
                        background: #FF3B30; width: 16px; height: 16px; border-radius: 50%;
                        border: 3px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.3);
                    }
                </style>
            </head>
            <body>
                <div id="map"></div>
                <script>
                    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([12.9141, 74.8560], 14);
                    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
                    
                    var userIcon = L.divIcon({className: 'custom-div-icon', html: "<div class='user-location'></div>", iconSize: [20, 20], iconAnchor: [10, 10]});
                    L.marker([12.9141, 74.8560], {icon: userIcon}).addTo(map);

                    var routeData = ${routeGeoJson};
                    if (routeData) {
                        var routeLayer = L.geoJSON(routeData, {
                            style: { color: '#5D5FEF', weight: 6, opacity: 0.85, lineCap: 'round' } 
                        }).addTo(map);
                        
                        var destIcon = L.divIcon({className: 'dest-marker', iconSize: [20, 20], iconAnchor: [10, 10]});
                        L.marker([${destLat}, ${destLon}], {icon: destIcon}).addTo(map);
                        
                        map.fitBounds(routeLayer.getBounds(), {padding: [80, 80]});
                    }
                </script>
            </body>
            </html>
        `;
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            
            <TouchableOpacity 
                style={[styles.backBtn, { backgroundColor: theme.card }]} 
                onPress={() => {
                    if(step === 2) { 
                        setStep(1); setRouteData(null); setDestination(''); setSuggestions([]); setSelectedPool(null);
                    } else {
                        navigation.goBack();
                    }
                }}
            >
                <Ionicons name="arrow-back" size={24} color={theme.text} />
            </TouchableOpacity>

            <WebView key={step} source={{ html: generateMapHtml(), baseUrl: '' }} style={{ flex: 1 }} androidLayerType="hardware" />

            {/* STEP 1: SEARCH */}
            {step === 1 ? (
                <View style={[styles.searchContainer, { backgroundColor: theme.card }]}>
                    <View style={styles.searchHeader}>
                         <View style={[styles.purpleDotBadge, {backgroundColor: theme.accent}]} />
                         <Text style={[styles.label, { color: theme.text }]}>WHERE TO?</Text>
                    </View>
                    <View style={[styles.inputRow, { backgroundColor: theme.input }]}>
                        <Ionicons name="search" size={20} color={theme.sub} />
                        <TextInput 
                            style={[styles.input, { color: theme.text }]} 
                            placeholder="Search Location..." 
                            placeholderTextColor={theme.placeholder}
                            value={destination}
                            onChangeText={fetchSuggestions}
                        />
                        {loading ? <ActivityIndicator color={theme.accent} style={{marginLeft: 10}} /> : null}
                    </View>
                    {suggestions.length > 0 ? (
                        <View style={[styles.suggestionList, { backgroundColor: theme.card, borderColor: theme.border }]}>
                            <FlatList
                                data={suggestions}
                                keyExtractor={(item) => String(item.place_id)}
                                keyboardShouldPersistTaps="handled"
                                renderItem={({ item }) => (
                                    <TouchableOpacity style={styles.suggestionItem} onPress={() => selectPlace(item)}>
                                        <Ionicons name="location-outline" size={18} color={theme.sub} />
                                        <Text style={[styles.suggestionText, { color: theme.text }]} numberOfLines={1}>{item.display_name}</Text>
                                    </TouchableOpacity>
                                )}
                            />
                        </View>
                    ) : null}
                </View>
            ) : null}

            {/* STEP 2: RIDE SELECTION */}
            {step === 2 && routeData ? (
                <Animated.View style={[styles.bottomSheet, { backgroundColor: theme.sheet, transform: [{ translateY: bottomSheetAnim }] }]}>
                    <View style={[styles.handle, { backgroundColor: theme.border }]} />
                    
                    <View style={styles.sheetHeader}>
                        <View>
                            <Text style={[styles.sheetTitle, { color: theme.text }]}>Select Ride</Text>
                            <Text style={[styles.sheetSub, { color: theme.sub }]}>{routeData.distanceKm} km • {routeData.durationMin} mins</Text>
                        </View>
                        <View style={{alignItems: 'flex-end'}}>
                            <Text style={[styles.meetLabel, {color: theme.sub}]}>Meeting Point</Text>
                            <Text style={[styles.meetVal, {color: theme.text}]}>Nearby Bus Stand</Text>
                        </View>
                    </View>

                    {/* VEHICLE LIST */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.vehicleList} contentContainerStyle={{paddingRight: 20}}>
                        {POOL_OPTIONS.map((pool) => {
                            const isSelected = selectedPool === pool.id;
                            return (
                                <TouchableOpacity 
                                    key={pool.id} 
                                    style={[
                                        styles.vehicleCard, 
                                        { 
                                            backgroundColor: isSelected ? theme.selectedBg : theme.card,
                                            borderColor: isSelected ? theme.activeBorder : theme.border,
                                            borderWidth: isSelected ? 2 : 1,
                                        }
                                    ]}
                                    onPress={() => { Haptics.selectionAsync(); setSelectedPool(pool.id); }}
                                    activeOpacity={0.9}
                                >
                                    <View style={styles.cardHeader}>
                                        <Text style={[styles.carName, { color: theme.text }]}>{pool.name}</Text>
                                        <View style={styles.seatsBadge}>
                                            <Ionicons name="person" size={10} color={theme.sub} />
                                            <Text style={{fontSize: 10, color: theme.sub, marginLeft: 2}}>{pool.seats}</Text>
                                        </View>
                                    </View>
                                    
                                    <MaterialCommunityIcons 
                                        name={pool.icon} 
                                        size={55} 
                                        color={pool.iconColor} 
                                        style={{alignSelf:'center', marginVertical: 10}}
                                    />
                                    
                                    <View>
                                        <Text style={{fontSize: 10, color: theme.sub}}>{pool.desc}</Text>
                                        <Text style={[styles.carPrice, { color: theme.price }]}>₹{getPrice(pool)}</Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    {/* PAYMENT METHOD */}
                    <View style={styles.paymentRow}>
                        <TouchableOpacity style={[styles.payOpt, paymentMethod === 'cash' && {backgroundColor: theme.selectedBg, borderColor: theme.accent, borderWidth: 1}]} onPress={() => setPaymentMethod('cash')}>
                            <Ionicons name="cash-outline" size={18} color={theme.text} />
                            <Text style={[styles.payText, {color: theme.text}]}>Cash</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.payOpt, paymentMethod === 'online' && {backgroundColor: theme.selectedBg, borderColor: theme.accent, borderWidth: 1}]} onPress={() => setPaymentMethod('online')}>
                            <Ionicons name="card-outline" size={18} color={theme.text} />
                            <Text style={[styles.payText, {color: theme.text}]}>Online</Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity 
                        style={[styles.bookBtn, { backgroundColor: selectedPool ? theme.activeBorder : theme.border }]}
                        disabled={!selectedPool}
                        onPress={handleConfirm}
                    >
                        <Text style={[styles.bookText, {color: selectedPool ? (isDarkMode ? 'black' : 'white') : theme.sub}]}>
                            {selectedPool ? 'Confirm Request' : 'Select a Ride'}
                        </Text>
                    </TouchableOpacity>
                </Animated.View>
            ) : null}

            {/* 🟢 RIDE PUBLISHED POPUP */}
            <Modal transparent={true} visible={isPublishing} animationType="fade">
                <View style={styles.modalContainer}>
                    <View style={[styles.modalContent, {backgroundColor: theme.card}]}>
                        <ActivityIndicator size="large" color={theme.accent} />
                        <Text style={[styles.modalTitle, {color: theme.text}]}>Broadcasting...</Text>
                        <Text style={[styles.modalSub, {color: theme.sub}]}>Notifying drivers nearby</Text>
                    </View>
                </View>
            </Modal>

        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    backBtn: { position: 'absolute', top: 50, left: 20, zIndex: 10, padding: 10, borderRadius: 25, elevation: 5, shadowColor: '#000', shadowOffset: {width:0, height:2}, shadowOpacity: 0.1 },
    searchContainer: { position: 'absolute', top: 110, left: 20, right: 20, padding: 20, borderRadius: 24, elevation: 10, shadowColor: '#000', shadowOffset: {width:0, height:4}, shadowOpacity: 0.1, shadowRadius: 10, maxHeight: Dimensions.get('window').height * 0.6 },
    searchHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    purpleDotBadge: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
    label: { fontSize: 14, fontWeight: '700', letterSpacing: 0.5 },
    inputRow: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16 },
    input: { flex: 1, fontSize: 16, fontWeight: '600', marginLeft: 10 },
    suggestionList: { marginTop: 10, borderRadius: 12, borderWidth: 1, maxHeight: 200, overflow: 'hidden' },
    suggestionItem: { flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
    suggestionText: { marginLeft: 10, fontSize: 14, flex: 1 },
    
    bottomSheet: { position: 'absolute', bottom: 0, width: '100%', padding: 25, borderTopLeftRadius: 32, borderTopRightRadius: 32, elevation: 30, shadowColor: '#000', shadowOffset: {width:0, height:-4}, shadowOpacity: 0.1, shadowRadius: 10 },
    handle: { width: 40, height: 5, borderRadius: 2.5, alignSelf: 'center', marginBottom: 20 },
    sheetHeader: { flexDirection:'row', justifyContent:'space-between', alignItems:'center' },
    sheetTitle: { fontSize: 20, fontWeight: '700' },
    sheetSub: { fontSize: 13, marginTop: 4, fontWeight: '500' },
    meetLabel: { fontSize: 10, fontWeight: '600' },
    meetVal: { fontSize: 12, fontWeight: '700' },
    
    vehicleList: { marginTop: 20, marginBottom: 20 },
    vehicleCard: { width: 140, height: 175, padding: 15, borderRadius: 18, marginRight: 12, justifyContent: 'space-between', shadowColor: "#000", shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    seatsBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F5', padding: 4, borderRadius: 6 },
    carName: { fontWeight: '700', fontSize: 14 },
    carPrice: { fontSize: 18, fontWeight: '800' },
    
    paymentRow: { flexDirection: 'row', marginBottom: 20 },
    payOpt: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 12, marginRight: 10, borderWidth: 1, borderColor: 'transparent' },
    payText: { marginLeft: 8, fontWeight: '600', fontSize: 13 },
    bookBtn: { padding: 18, borderRadius: 20, alignItems: 'center' },
    bookText: { fontWeight: '700', fontSize: 16 },
    modalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
    modalContent: { width: 200, padding: 30, borderRadius: 20, alignItems: 'center' },
    modalTitle: { marginTop: 15, fontWeight: '700', fontSize: 16 },
    modalSub: { marginTop: 5, fontSize: 12 }
});