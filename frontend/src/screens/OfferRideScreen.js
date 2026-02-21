import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TouchableOpacity, StyleSheet, Dimensions, 
    TextInput, ScrollView, Alert, Modal, ActivityIndicator, FlatList, Platform, StatusBar, KeyboardAvoidingView, Keyboard,
    Animated, Linking
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

const THEMES = {
    light: { bg: '#F8F9FA', text: '#1A1A2E', card: '#FFFFFF', input: '#F5F5F5', border: '#E0E0E0', sub: '#888', accent: '#5D5FEF', listBg: '#FFF', success: '#00C853', selectedBg: '#F0F0FF' },
    dark: { bg: '#050511', text: '#FFFFFF', card: '#151525', input: '#1F1F2E', border: '#232333', sub: '#AAA', accent: '#5D5FEF', listBg: '#1F1F2E', success: '#00E676', selectedBg: '#252540' }
};

const FUEL_PRICE = 102; const SHARING_RATIO = 0.6; const ITEM_HEIGHT = 60; const VISIBLE_ITEMS = 3; 

// 🟢 WHATSAPP VIRAL SHARE COMPONENT
const SuccessAnimation = ({ visible, onFinish, rideData }) => {
    const scaleAnim = useRef(new Animated.Value(0)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            Animated.parallel([
                Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 50, useNativeDriver: true }),
                Animated.timing(opacityAnim, { toValue: 1, duration: 200, useNativeDriver: true })
            ]).start();
        } else {
            scaleAnim.setValue(0); opacityAnim.setValue(0);
        }
    }, [visible]);

    const shareToWhatsApp = () => {
        Haptics.selectionAsync();
        const msg = `🚗 I'm driving from ${rideData?.origin.split(',')[0]} to ${rideData?.dest.split(',')[0]}! I have ${rideData?.seats} seats available for ₹${rideData?.price}. Book your seat on CoRide now! 📲`;
        Linking.openURL(`whatsapp://send?text=${encodeURIComponent(msg)}`);
    };

    if (!visible) return null;
    return (
        <View style={styles.successOverlay}>
            <Animated.View style={[styles.successCard, { opacity: opacityAnim, transform: [{ scale: scaleAnim }] }]}>
                <View style={[styles.checkCircle, { backgroundColor: '#5D5FEF' }]}>
                    <Ionicons name="people" size={45} color="white" />
                </View>
                <View style={{ position: 'absolute', top: 35, right: 65, backgroundColor: '#00C853', borderRadius: 15, padding: 2, borderWidth: 3, borderColor: 'white' }}>
                    <Ionicons name="checkmark" size={20} color="white" />
                </View>
                <Text style={styles.successTitle}>Ride Published!</Text>
                
                <TouchableOpacity style={styles.waBtn} onPress={shareToWhatsApp}>
                    <Ionicons name="logo-whatsapp" size={20} color="white" />
                    <Text style={styles.waText}>Share to WhatsApp</Text>
                </TouchableOpacity>

                <TouchableOpacity style={{ marginTop: 20 }} onPress={onFinish}>
                    <Text style={{ color: '#888', fontWeight: 'bold' }}>Go to Home</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );
};

const getNext7Days = () => {
    const days = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(); d.setDate(d.getDate() + i);
        let label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
        if (i === 0) label = "Today"; if (i === 1) label = "Tmrw";
        days.push(label);
    }
    return days;
};

export default function OfferRideScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true, vehicleData } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [selectedVehicle, setSelectedVehicle] = useState(vehicleData || null);
    const [fetchingVehicle, setFetchingVehicle] = useState(!vehicleData);
    const [fromText, setFromText] = useState(''); const [toText, setToText] = useState('');
    const [fromCoords, setFromCoords] = useState(null); const [toCoords, setToCoords] = useState(null);     
    const [suggestions, setSuggestions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [mapLoaded, setMapLoaded] = useState(false);
    const [seats, setSeats] = useState(3); const [price, setPrice] = useState(0); const [totalCost, setTotalCost] = useState(0); 
    const [distance, setDistance] = useState(0); const [routePath, setRoutePath] = useState([]); 
    const [dateList] = useState(getNext7Days()); const [selectedDateIndex, setSelectedDateIndex] = useState(0); 
    const [showPicker, setShowPicker] = useState(false);
    const [hour, setHour] = useState(8); const [minute, setMinute] = useState('00'); const [ampm, setAmpm] = useState('AM');
    const [isPublishing, setIsPublishing] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('cash'); 
    const [meetingPoint, setMeetingPoint] = useState('');

    const scrollViewRef = useRef(null);
    const hours = Array.from({length: 12}, (_, i) => i + 1);
    const minutes = Array.from({length: 12}, (_, i) => (i * 5).toString().padStart(2, '0'));
    const ampms = ['AM', 'PM'];

    useEffect(() => { if (!selectedVehicle) fetchVerifiedVehicle(); }, []);

    const fetchVerifiedVehicle = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data } = await supabase.from('vehicles').select('*').eq('user_id', user.id).eq('verification_status', 'Verified').order('created_at', { ascending: false }).limit(1).single();
            if (data) setSelectedVehicle(data);
        } catch (error) {} finally { setFetchingVehicle(false); }
    };

    useEffect(() => { if (selectedVehicle) setSeats(selectedVehicle.type === 'Bike' ? 1 : 3); }, [selectedVehicle]);

    useEffect(() => {
        if (distance > 0 && selectedVehicle) {
            let mileage = 15; 
            switch (selectedVehicle.mileage_category) {
                case 'Bike': mileage = 45; break; case 'Economy': mileage = 18; break; 
                case 'Sedan': mileage = 14; break; case 'SUV': mileage = 10; break; default: mileage = 15;
            }
            const rawFuelCost = (distance / mileage) * FUEL_PRICE;
            const discountedTotalCost = rawFuelCost * SHARING_RATIO;
            const totalPeople = (selectedVehicle.type === 'Bike' ? 1 : seats) + 1; 
            let pricePerSeat = Math.round(discountedTotalCost / totalPeople);
            if (pricePerSeat < 10) pricePerSeat = 10;
            setTotalCost(Math.round(discountedTotalCost)); setPrice(pricePerSeat);
        }
    }, [distance, selectedVehicle, seats]);

    const handlePublish = async () => {
        if (!fromText || !toText || !selectedVehicle) { Alert.alert("Missing Info", "Enter location details."); return; }
        setIsPublishing(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const now = new Date(); const tripDate = new Date(now); tripDate.setDate(now.getDate() + selectedDateIndex);
            let hourInt = parseInt(hour);
            if (ampm === 'PM' && hourInt !== 12) hourInt += 12;
            if (ampm === 'AM' && hourInt === 12) hourInt = 0;
            tripDate.setHours(hourInt, parseInt(minute), 0);

            const finalSeats = selectedVehicle.type === 'Bike' ? 1 : seats;

            const { error } = await supabase.from('rides').insert([{
                driver_id: user.id, vehicle_id: selectedVehicle.id,
                origin_text: fromText, origin_lat: fromCoords ? fromCoords[0] : 0, origin_lon: fromCoords ? fromCoords[1] : 0,
                dest_text: toText, dest_lat: toCoords ? toCoords[0] : 0, dest_lon: toCoords ? toCoords[1] : 0,
                distance_km: parseFloat(distance), total_fuel_cost: totalCost, total_seats: finalSeats,
                seats_booked: 0, departure_time: tripDate.toISOString(), status: 'scheduled'
            }]);

            if (error) throw error;
            setIsPublishing(false);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setShowSuccess(true); 
        } catch (error) { setIsPublishing(false); Alert.alert("Error", error.message); }
    };

    const calculateRoute = async (start, end) => {
        setLoading(true);
        try {
            const response = await fetch(`http://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`);
            const data = await response.json();
            if (data.routes?.[0]) {
                setDistance((data.routes[0].distance / 1000).toFixed(1));
                setRoutePath(data.routes[0].geometry.coordinates); 
            }
        } catch (e) {} finally { setLoading(false); }
    };

    const generateMapHtml = () => {
        const centerLat = fromCoords ? fromCoords[0] : 12.9141; const centerLon = fromCoords ? fromCoords[1] : 74.8560;
        const routeJson = routePath.length > 0 ? JSON.stringify(routePath.map(p => [p[1], p[0]])) : '[]';
        return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" /><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" /><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><style>body { margin: 0; padding: 0; background-color: #ffffff !important; } #map { width: 100%; height: 100vh; }</style></head><body><div id="map"></div><script>var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${centerLat}, ${centerLon}], 13); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map); var latlngs = ${routeJson}; if (latlngs.length > 0) { var polyline = L.polyline(latlngs, {color: '#5D5FEF', weight: 5}).addTo(map); map.fitBounds(polyline.getBounds(), {padding: [50, 50]}); L.marker(latlngs[0]).addTo(map); L.marker(latlngs[latlngs.length - 1]).addTo(map); } else { L.marker([${centerLat}, ${centerLon}]).addTo(map); } </script></body></html>`;
    };

    const fetchSuggestions = async (query, field) => { 
        if (field === 'from') setFromText(query); else setToText(query); 
        if (query.length < 2) { setSuggestions([]); return; } 
        try { 
            const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=12.9141&lon=74.8560&limit=5`);
            const data = await response.json(); 
            if (data.features) {
                setSuggestions(data.features.map(item => {
                    const props = item.properties;
                    const nameParts = [props.name, props.city || props.town || props.county, props.state];
                    return { display_name: nameParts.filter(Boolean).join(', '), lat: item.geometry.coordinates[1], lon: item.geometry.coordinates[0], field };
                }));
            }
        } catch (error) { setSuggestions([]); } 
    };

    const selectLocation = (place) => { 
        Keyboard.dismiss(); 
        const coords = [parseFloat(place.lat), parseFloat(place.lon)]; 
        const name = place.display_name.split(',')[0]; 
        if (place.field === 'from') { setFromText(name); setFromCoords(coords); } 
        else { setToText(name); setToCoords(coords); } 
        setSuggestions([]); 
        if ((place.field === 'from' && toCoords) || (place.field === 'to' && fromCoords)) {
            calculateRoute(place.field === 'from' ? coords : fromCoords, place.field === 'from' ? toCoords : coords);
        } 
    };

    const ScrollWheel = ({ items, selectedValue, onValueChange, width = 70 }) => { const flatListRef = useRef(null); useEffect(() => { const index = items.indexOf(selectedValue); if (index !== -1 && flatListRef.current) setTimeout(() => flatListRef.current?.scrollToIndex({ index, animated: false }), 200); }, []); return ( <View style={{ height: ITEM_HEIGHT * VISIBLE_ITEMS, width: width, overflow: 'hidden' }}><View style={[styles.highlightBar, { top: ITEM_HEIGHT, borderColor: theme.border }]} pointerEvents="none" /><FlatList ref={flatListRef} data={items} keyExtractor={(item) => item.toString()} showsVerticalScrollIndicator={false} snapToInterval={ITEM_HEIGHT} decelerationRate="fast" contentContainerStyle={{ paddingVertical: ITEM_HEIGHT }} onMomentumScrollEnd={(e) => { const index = Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT); if(items[index] !== selectedValue) { Haptics.selectionAsync(); onValueChange(items[index]); } }} getItemLayout={(_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })} renderItem={({ item }) => ( <View style={{ height: ITEM_HEIGHT, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: item === selectedValue ? theme.accent : theme.sub, fontSize: item === selectedValue ? 20 : 16, fontWeight: item === selectedValue ? '800' : '400', opacity: item === selectedValue ? 1 : 0.4 }}>{item}</Text></View> )} /></View> ); };

    if (fetchingVehicle) return <View style={[styles.container, { backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator size="large" color={theme.accent} /></View>;

    return (
        <View style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            <View style={[styles.header, { backgroundColor: theme.card, paddingTop: Platform.OS === 'ios' ? 50 : STATUS_BAR_HEIGHT + 15 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}><Ionicons name="arrow-back" size={28} color={theme.accent} /></TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Offer a Ride</Text>
            </View>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                <ScrollView ref={scrollViewRef} contentContainerStyle={{ paddingBottom: 150 }}>
                    {selectedVehicle && (<View style={[styles.vehicleCard, { backgroundColor: theme.card, borderColor: theme.border }]}><View style={styles.vIconBg}><MaterialCommunityIcons name={selectedVehicle.type === 'Bike' ? 'motorbike' : 'car'} size={32} color={theme.accent} /></View><View style={{ flex: 1, marginLeft: 15 }}><Text style={[styles.vLabel, { color: theme.sub }]}>PUBLISHING FOR</Text><Text style={[styles.vName, { color: theme.text }]}>{selectedVehicle.model}</Text><Text style={[styles.vPlate, { color: theme.sub }]}>{selectedVehicle.plate_number}</Text></View></View>)}
                    <View style={[styles.card, { backgroundColor: theme.card, zIndex: 20 }]}>
                        <View style={styles.inputRow}><Ionicons name="radio-button-on" size={20} color={theme.accent} /><TextInput style={[styles.input, { color: theme.text }]} placeholder="Leaving from..." placeholderTextColor={theme.sub} value={fromText} onChangeText={(t) => fetchSuggestions(t, 'from')} onFocus={() => setSuggestions([])} /></View>
                        <View style={[styles.divider, { backgroundColor: theme.border }]} />
                        <View style={styles.inputRow}><Ionicons name="location" size={20} color="#FF3B30" /><TextInput style={[styles.input, { color: theme.text }]} placeholder="Going to..." placeholderTextColor={theme.sub} value={toText} onChangeText={(t) => fetchSuggestions(t, 'to')} onFocus={() => setSuggestions([])} /></View>
                        {distance > 0 && <View style={{flexDirection:'row', alignItems:'center', marginTop:10, padding:10, backgroundColor: theme.selectedBg, borderRadius:10}}><MaterialCommunityIcons name="map-marker-distance" size={20} color={theme.accent} /><Text style={{marginLeft:10, color: theme.text, fontWeight:'bold'}}>Distance: {distance} km</Text></View>}
                        {suggestions.length > 0 && <View style={[styles.suggestionList, { backgroundColor: theme.listBg, borderColor: theme.border }]}>{suggestions.map((item, index) => (<TouchableOpacity key={index} style={styles.suggestionItem} onPress={() => selectLocation(item)}><Ionicons name="location-outline" size={16} color={theme.sub} /><Text style={[styles.suggestionText, { color: theme.text }]} numberOfLines={1}>{item.display_name}</Text></TouchableOpacity>))}</View>}
                    </View>
                    <View style={[styles.mapPreview, { zIndex: 1 }]}>
                        {!mapLoaded && <ActivityIndicator size="small" color={theme.accent} style={{position:'absolute', zIndex:10, alignSelf:'center', top:'40%'}} />}
                        <WebView key={routePath.length} source={{ html: generateMapHtml(), baseUrl: '' }} style={{ flex: 1, backgroundColor: 'transparent' }} scrollEnabled={false} onLoadEnd={() => setMapLoaded(true)} originWhitelist={['*']} />
                    </View>
                    <View style={styles.rowCard}>
                        <TouchableOpacity style={[styles.miniCard, { backgroundColor: theme.card, marginRight: 10, flex: 1.5 }]} onPress={() => setShowPicker(true)}><Text style={styles.label}>DEPARTURE</Text><Text style={[styles.valueText, { color: theme.text, fontSize: 16 }]}>{dateList[selectedDateIndex]}, {hour}:{minute} {ampm}</Text></TouchableOpacity>
                        <View style={[styles.miniCard, { backgroundColor: theme.card, flex: 1 }]}><Text style={styles.label}>PRICE / SEAT</Text><Text style={{fontSize: 22, fontWeight:'bold', color: theme.success}}>₹{price}</Text><Text style={{fontSize: 10, color: theme.sub}}>Cost: ₹{totalCost}</Text></View>
                    </View>
                    <View style={[styles.card, { backgroundColor: theme.card }]}>
                        <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:15}}>
                            <Text style={[styles.label, { marginBottom: 0, fontSize: 14 }]}>{selectedVehicle?.type === 'Bike' ? 'Empty Seat' : 'Empty Seats'}</Text>
                            <View style={styles.counterRow}>{selectedVehicle?.type === 'Bike' ? (<View style={{flexDirection:'row', alignItems:'center'}}><Ionicons name="lock-closed" size={16} color={theme.sub} /><Text style={{color: theme.sub, fontWeight:'bold', marginLeft:5}}>1 (Fixed)</Text></View>) : (<><TouchableOpacity onPress={() => setSeats(Math.max(1, seats - 1))}><Ionicons name="remove-circle-outline" size={32} color={theme.sub} /></TouchableOpacity><Text style={[styles.counterText, { color: theme.text }]}>{seats}</Text><TouchableOpacity onPress={() => setSeats(Math.min(6, seats + 1))}><Ionicons name="add-circle" size={32} color={theme.accent} /></TouchableOpacity></>)}</View>
                        </View>
                        <View style={[styles.divider, { backgroundColor: theme.border, marginBottom: 15, marginLeft:0 }]} />
                        <TextInput style={[styles.input, { color: theme.text }]} placeholder="Meeting Point (e.g. Bus Stand)" placeholderTextColor={theme.sub} value={meetingPoint} onChangeText={setMeetingPoint} />
                    </View>
                    <View style={[styles.card, { backgroundColor: theme.card, flexDirection:'row', alignItems:'center', justifyContent:'space-between' }]}><Text style={[styles.valueText, { color: theme.text, fontSize:14, marginLeft:0 }]}>Payment Method</Text><View style={{flexDirection:'row'}}><TouchableOpacity onPress={() => setPaymentMethod('cash')} style={[styles.payBtn, paymentMethod === 'cash' && {borderColor: theme.accent, backgroundColor: theme.selectedBg}]}><Text style={{color: theme.text, fontSize:12, fontWeight: paymentMethod === 'cash'?'700':'400'}}>Cash</Text></TouchableOpacity><TouchableOpacity onPress={() => setPaymentMethod('online')} style={[styles.payBtn, paymentMethod === 'online' && {borderColor: theme.accent, backgroundColor: theme.selectedBg}]}><Text style={{color: theme.text, fontSize:12, fontWeight: paymentMethod === 'online'?'700':'400'}}>Online</Text></TouchableOpacity></View></View>
                </ScrollView>
            </KeyboardAvoidingView>
            <View style={[styles.footer, { backgroundColor: theme.card }]}><TouchableOpacity style={styles.publishBtn} onPress={handlePublish}><Text style={styles.publishText}>Publish Ride</Text></TouchableOpacity></View>
            
            {/* 🟢 SUCCESS COMPONENT CALL */}
            <SuccessAnimation 
                visible={showSuccess} 
                rideData={{ origin: fromText, dest: toText, seats: seats, price: price }}
                onFinish={() => { setShowSuccess(false); navigation.navigate('Home', { isDarkMode }); }} 
            />

            <Modal visible={isPublishing && !showSuccess} transparent animationType="fade"><View style={styles.modalBg}><ActivityIndicator size="large" color="#fff" /></View></Modal>
            <Modal visible={showPicker} transparent animationType="slide"><View style={styles.modalBg}><View style={[styles.modalCard, { backgroundColor: theme.card, paddingBottom: 40 }]}><View style={styles.modalHeader}><Text style={[styles.modalTitle, { color: theme.text, fontSize: 18 }]}>Pick Departure</Text><TouchableOpacity onPress={() => setShowPicker(false)}><Ionicons name="close" size={28} color={theme.sub} /></TouchableOpacity></View><View style={styles.timeContainer}><ScrollWheel items={dateList} selectedValue={dateList[selectedDateIndex]} onValueChange={(val) => setSelectedDateIndex(dateList.indexOf(val))} width={100} /><ScrollWheel items={hours} selectedValue={hour} onValueChange={setHour} width={60} /><Text style={{fontSize: 30, fontWeight:'bold', color: theme.text, marginHorizontal: 5}}>:</Text><ScrollWheel items={minutes} selectedValue={minute} onValueChange={setMinute} width={60} /><ScrollWheel items={ampms} selectedValue={ampm} onValueChange={setAmpm} width={60} /></View><TouchableOpacity style={[styles.publishBtn, { marginTop: 30, height: 55 }]} onPress={() => setShowPicker(false)}><Text style={[styles.publishText, { fontSize: 18 }]}>Confirm</Text></TouchableOpacity></View></View></Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15, elevation: 2 },
    backBtn: { padding: 5, marginLeft: -5 },
    headerTitle: { fontSize: 20, fontWeight: 'bold', marginLeft: 15 },
    vehicleCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 20, padding: 15, borderRadius: 16, borderWidth: 1, elevation: 1 },
    vIconBg: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(93, 95, 239, 0.1)', justifyContent: 'center', alignItems: 'center' },
    vLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
    vName: { fontSize: 16, fontWeight: 'bold' },
    vPlate: { fontSize: 12 },
    card: { marginHorizontal: 20, marginTop: 20, padding: 15, borderRadius: 16, elevation: 2, shadowColor:'#000', shadowOpacity:0.1, shadowRadius:5 },
    rowCard: { flexDirection: 'row', marginHorizontal: 20, marginTop: 20 },
    miniCard: { flex: 1, padding: 20, borderRadius: 16, elevation: 2, alignItems: 'center', justifyContent:'center' },
    inputRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
    input: { flex: 1, marginLeft: 10, fontSize: 16, fontWeight: '600' },
    divider: { height: 1, marginLeft: 30 },
    suggestionList: { position: 'absolute', top: 120, left: 0, right: 0, borderWidth: 1, borderRadius: 12, maxHeight: 200, zIndex: 999, elevation: 20, shadowColor: '#000', shadowOffset: {width:0, height:5}, shadowOpacity: 0.2, shadowRadius: 10 },
    suggestionItem: { padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee', flexDirection: 'row', alignItems: 'center' },
    suggestionText: { marginLeft: 10, fontSize: 14 },
    mapPreview: { height: 150, marginHorizontal: 20, marginTop: 20, borderRadius: 16, overflow: 'hidden', elevation: 2, backgroundColor: '#f0f0f0' },
    label: { fontSize: 11, color: '#888', fontWeight: '800', marginBottom: 8, letterSpacing: 0.5 },
    valueText: { fontSize: 16, fontWeight: 'bold' },
    counterRow: { flexDirection: 'row', alignItems: 'center' },
    counterText: { fontSize: 22, fontWeight: 'bold', marginHorizontal: 15 },
    footer: { position: 'absolute', bottom: 0, width: '100%', padding: 25, elevation: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
    publishBtn: { backgroundColor: '#5D5FEF', padding: 18, borderRadius: 16, alignItems: 'center', shadowColor: '#5D5FEF', shadowOpacity: 0.3, shadowOffset: {width:0, height:4} },
    publishText: { color: 'white', fontWeight: 'bold', fontSize: 18 },
    payBtn: { paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#ccc', marginLeft: 10 },
    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalCard: { padding: 25, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingBottom: 50 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
    modalTitle: { fontSize: 18, fontWeight: 'bold' },
    timeContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: ITEM_HEIGHT * VISIBLE_ITEMS },
    highlightBar: { position: 'absolute', width: '100%', height: ITEM_HEIGHT, borderTopWidth: 1, borderBottomWidth: 1, backgroundColor: 'rgba(0,0,0,0.03)', zIndex: 10 },
    wheelText: { textAlign: 'center' },
    
    // Success Overlay Styles
    successOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
    successCard: { width: 280, paddingVertical: 35, backgroundColor: 'white', borderRadius: 24, justifyContent: 'center', alignItems: 'center', elevation: 15 },
    checkCircle: { width: 90, height: 90, borderRadius: 45, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    successTitle: { fontSize: 24, fontWeight: '900', color: '#1A1A2E' },
    successSub: { fontSize: 14, color: '#888', marginTop: 8 },
    waBtn: { backgroundColor: '#25D366', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30, marginTop: 25, elevation: 5 },
    waText: { color: 'white', fontWeight: 'bold', fontSize: 16, marginLeft: 8 }
});