import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, Dimensions, 
    SafeAreaView, StatusBar, FlatList, ActivityIndicator, Keyboard, Alert,
    Animated, Platform, KeyboardAvoidingView 
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native'; 
import { supabase } from '../lib/supabase';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#888899', input: '#F1F3F5', primary: '#5D5FEF', border: '#E0E0E0', success: '#00C853' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', input: '#1F1F2E', primary: '#5D5FEF', border: '#232333', success: '#00E676' }
};

const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

// 🟢 PREMIUM BOOKING ANIMATION
const BookingSuccessAnimation = ({ visible, onFinish, type }) => {
    const slideAnim = useRef(new Animated.Value(-200)).current;
    const scaleAnim = useRef(new Animated.Value(0)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            Animated.sequence([
                Animated.timing(opacityAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
                Animated.spring(slideAnim, { toValue: 0, friction: 5, tension: 40, useNativeDriver: true }),
                Animated.spring(scaleAnim, { toValue: 1, friction: 4, tension: 50, useNativeDriver: true }),
                Animated.delay(2000)
            ]).start(onFinish);
        } else {
            slideAnim.setValue(-200); scaleAnim.setValue(0); opacityAnim.setValue(0);
        }
    }, [visible]);

    if (!visible) return null;

    return (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', zIndex: 10000, opacity: opacityAnim }]}>
            <View style={{ width: 280, padding: 30, backgroundColor: 'white', borderRadius: 24, alignItems: 'center', elevation: 15 }}>
                <Animated.View style={{ transform: [{ translateX: slideAnim }], marginBottom: 10 }}>
                    <Ionicons name={type === 'Bike' ? 'bicycle' : 'car-sport'} size={70} color="#5D5FEF" />
                </Animated.View>
                <Animated.View style={{ position: 'absolute', top: 50, right: 60, transform: [{ scale: scaleAnim }] }}>
                    <View style={{ backgroundColor: '#00C853', borderRadius: 15, padding: 2 }}>
                        <Ionicons name="checkmark" size={24} color="white" />
                    </View>
                </Animated.View>
                <Text style={{ fontSize: 24, fontWeight: '900', color: '#1A1A2E', marginTop: 10 }}>Seat Secured!</Text>
                <Text style={{ fontSize: 14, color: '#8E8E93', textAlign: 'center', marginTop: 8, lineHeight: 20 }}>
                    You're sharing a ride! Thanks for reducing traffic and CO2. 🌱
                </Text>
            </View>
        </Animated.View>
    );
};

export default function FindRideScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true, initialFilter = 'All' } = route.params || {}; 
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [fromText, setFromText] = useState('');
    const [toText, setToText] = useState('');
    const [fromCoords, setFromCoords] = useState(null); // 🟢 Needed for Math Search
    const [toCoords, setToCoords] = useState(null);     // 🟢 Needed for Math Search
    
    const [loading, setLoading] = useState(false);
    const [rides, setRides] = useState([]);
    const [searched, setSearched] = useState(false); 
    const [filterType, setFilterType] = useState(initialFilter); 
    const [suggestions, setSuggestions] = useState([]);
    const [activeField, setActiveField] = useState(null); 
    const [isLocating, setIsLocating] = useState(false);
    
    const [showSuccess, setShowSuccess] = useState(false);
    const [bookedType, setBookedType] = useState('Car');
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => { if (initialFilter !== 'All') setFilterType(initialFilter); }, [initialFilter]);

    useEffect(() => {
        if (loading) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true })
                ])
            ).start();
        } else { pulseAnim.setValue(1); }
    }, [loading]);

    const handleBookRide = async (ride) => {
        Haptics.selectionAsync();
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { Alert.alert("Login Required", "Please log in to book a ride."); return; }
            if (user.id === ride.driver_id) { Alert.alert("Action Blocked", "You cannot book your own ride!"); return; }
            if (ride.seats_booked >= ride.total_seats) { Alert.alert("Ride Full", "Sorry, this ride is already full."); return; }

            Alert.alert("Confirm Booking", `Book a seat from ${ride.origin_text.split(',')[0]}?`, [
                { text: "Cancel", style: "cancel" },
                { text: "Confirm", style: "default", onPress: () => executeBooking(ride, user) }
            ]);
        } catch (error) { Alert.alert("Error", error.message); }
    };

    const executeBooking = async (ride, user) => {
        setLoading(true);
        try {
            // 1. Process Booking
            const { data, error } = await supabase.rpc('book_ride', { ride_id_input: ride.id, user_id_input: user.id });
            if (error) throw error;
            if (!data.success) { Alert.alert("Booking Failed", data.message); return; }

            // 2. 🟢 FIRE IN-APP NOTIFICATION TO DRIVER
            const userName = user.user_metadata?.full_name || 'Someone';
            await supabase.from('notifications').insert([{
                user_id: ride.driver_id,
                title: 'New Booking! 🎉',
                message: `${userName} just booked a seat for your ride to ${ride.dest_text.split(',')[0]}!`
            }]);

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            
            // 3. Trigger Animation
            setBookedType(ride.vehicle?.type || 'Car');
            setShowSuccess(true); 

        } catch (error) { Alert.alert("Error", "Transaction failed."); } 
        finally { setLoading(false); }
    };

    const fetchSuggestions = async (query, field) => {
        if (field === 'from') setFromText(query); else setToText(query);
        setActiveField(field);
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
        } catch (error) { console.log(error); setSuggestions([]); }
    };

    const handleCurrentLocation = async () => {
        setIsLocating(true); setSuggestions([]); Keyboard.dismiss();
        try {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') { Alert.alert('Permission Denied', 'Allow location access.'); return; }
            let location = await Location.getCurrentPositionAsync({});
            let addressResponse = await Location.reverseGeocodeAsync({ latitude: location.coords.latitude, longitude: location.coords.longitude });
            
            if (addressResponse.length > 0) {
                setFromText(addressResponse[0].city || "Current Location"); 
                // Save coordinates for radius search
                setFromCoords([location.coords.latitude, location.coords.longitude]);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        } catch (error) { Alert.alert("Error", "Could not fetch location."); } 
        finally { setIsLocating(false); }
    };

    const selectLocation = (item) => {
        const name = item.display_name.split(',')[0]; 
        const coords = [item.lat, item.lon];

        if (activeField === 'from') {
            setFromText(name);
            setFromCoords(coords);
        } else {
            setToText(name);
            setToCoords(coords);
        }
        setSuggestions([]); Keyboard.dismiss();
    };

    const handleSearch = async (overrideFilter = null) => {
        const currentFilter = overrideFilter || filterType; 
        setRides([]); setLoading(true); setSuggestions([]); setSearched(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        
        try {
            let filteredData = [];

            // 🟢 SMART MATH RADIUS SEARCH (BlaBlaCar algorithm)
            if (fromCoords || toCoords) {
                const { data, error } = await supabase.rpc('search_rides_in_radius', {
                    search_origin_lat: fromCoords ? fromCoords[0] : 0,
                    search_origin_lon: fromCoords ? fromCoords[1] : 0,
                    search_dest_lat: toCoords ? toCoords[0] : 0,
                    search_dest_lon: toCoords ? toCoords[1] : 0,
                    radius_km: 15.0 // Will match any ride within 15km!
                });
                
                if (error) throw error;
                
                // We still need to manually fetch vehicle & driver profiles since RPC returns raw rides
                if (data && data.length > 0) {
                    const rideIds = data.map(r => r.id);
                    const { data: fullData } = await supabase.from('rides')
                        .select(`*, vehicle:vehicles(*), driver:profiles(full_name)`)
                        .in('id', rideIds)
                        .order('departure_time', { ascending: true });
                    filteredData = fullData || [];
                }
            } else {
                // Fallback to text matching if they didn't select from dropdown
                let query = supabase.from('rides').select(`*, vehicle:vehicles(*), driver:profiles(full_name)`).eq('status', 'scheduled').order('departure_time', { ascending: true });
                if (fromText.length > 0) query = query.ilike('origin_text', `%${fromText}%`);
                if (toText.length > 0) query = query.ilike('dest_text', `%${toText}%`);
                const { data, error } = await query;
                if (error) throw error;
                filteredData = data || [];
            }

            // Apply Car/Bike Filter
            if (currentFilter !== 'All') {
                filteredData = filteredData.filter(ride => ride.vehicle?.type?.toLowerCase() === currentFilter.toLowerCase());
            }
            
            setRides(filteredData);
        } catch (error) { Alert.alert("Error", "Could not search rides."); } 
        finally { setLoading(false); }
    };

    const renderRideCard = ({ item }) => {
        const date = new Date(item.departure_time);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        const isBike = item.vehicle?.type === 'Bike';
        const effectiveSeats = isBike ? 1 : (item.total_seats || 3);
        const pricePerSeat = Math.round(item.total_fuel_cost / (effectiveSeats + 1));
        const seatsLeft = item.total_seats - item.seats_booked;

        return (
            <TouchableOpacity style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.cardHeader}>
                    <View style={styles.badge}><Text style={styles.badgeText}>{dateStr}, {timeStr}</Text></View>
                    <Text style={[styles.price, { color: theme.success }]}>₹{pricePerSeat}</Text>
                </View>
                <View style={styles.routeContainer}>
                    <View style={styles.timeline}>
                        <View style={[styles.dot, { backgroundColor: theme.primary }]} />
                        <View style={[styles.line, { backgroundColor: theme.border }]} />
                        <View style={[styles.dot, { backgroundColor: '#FF3B30' }]} />
                    </View>
                    <View style={styles.locations}>
                        <Text style={[styles.locText, { color: theme.text }]} numberOfLines={1}>{item.origin_text}</Text>
                        <Text style={[styles.locText, { color: theme.text, marginTop: 18 }]} numberOfLines={1}>{item.dest_text}</Text>
                    </View>
                </View>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <View style={styles.cardFooter}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={[styles.iconBox, { backgroundColor: theme.input }]}><MaterialCommunityIcons name={item.vehicle?.type === 'Bike' ? 'motorbike' : 'car'} size={20} color={theme.text} /></View>
                        <View>
                            <Text style={[styles.vehicleName, { color: theme.text }]}>{item.driver?.full_name?.split(' ')[0] || 'Driver'}'s {item.vehicle?.model}</Text>
                            <Text style={[styles.seats, { color: seatsLeft > 0 ? theme.sub : '#FF3B30', fontSize: 12 }]}>{seatsLeft > 0 ? `${seatsLeft} seats left` : 'Full'}</Text>
                        </View>
                    </View>
                    <TouchableOpacity style={[styles.bookBtn, { backgroundColor: seatsLeft > 0 ? theme.primary : theme.sub }]} disabled={seatsLeft === 0} onPress={() => handleBookRide(item)}>
                        <Text style={styles.bookText}>{seatsLeft > 0 ? 'Book' : 'Full'}</Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />

            <View style={[styles.header, { paddingTop: STATUS_BAR_HEIGHT + 10 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: theme.card }]}>
                    <Ionicons name="arrow-back" size={24} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Find a Ride</Text>
            </View>

            <View style={styles.filterRow}>
                {['All', 'Car', 'Bike'].map((type) => (
                    <TouchableOpacity key={type} disabled={loading} style={[styles.filterChip, { backgroundColor: filterType === type ? theme.primary : theme.input, borderWidth: 1, borderColor: filterType === type ? theme.primary : theme.border, opacity: loading ? 0.6 : 1 }]} onPress={() => { setFilterType(type); if(searched) handleSearch(type); }}>
                        <Text style={{ color: filterType === type ? 'white' : theme.text, fontWeight: '600' }}>{type}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, zIndex: 10 }}>
                <View style={[styles.searchContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <View style={styles.inputRow}>
                        <Ionicons name="radio-button-on" size={20} color={theme.primary} />
                        <TextInput placeholder="Leaving from..." placeholderTextColor={theme.sub} style={[styles.input, { color: theme.text }]} value={fromText} onChangeText={(t) => fetchSuggestions(t, 'from')} onFocus={() => { setActiveField('from'); setSuggestions([]); }} />
                        {fromText.length > 0 && (<TouchableOpacity onPress={() => { setFromText(''); setFromCoords(null); setSuggestions([]); }}><Ionicons name="close-circle" size={16} color={theme.sub} /></TouchableOpacity>)}
                    </View>
                    <View style={[styles.divider, { backgroundColor: theme.border }]} />
                    <View style={styles.inputRow}>
                        <Ionicons name="location" size={20} color="#FF3B30" />
                        <TextInput placeholder="Going to..." placeholderTextColor={theme.sub} style={[styles.input, { color: theme.text }]} value={toText} onChangeText={(t) => fetchSuggestions(t, 'to')} onFocus={() => { setActiveField('to'); setSuggestions([]); }} />
                        {toText.length > 0 && (<TouchableOpacity onPress={() => { setToText(''); setToCoords(null); setSuggestions([]); }}><Ionicons name="close-circle" size={16} color={theme.sub} /></TouchableOpacity>)}
                    </View>

                    {(suggestions.length > 0 || (activeField === 'from' && !fromText)) && (
                        <View style={[styles.suggestionList, { backgroundColor: theme.card, borderColor: theme.border }]}>
                            {activeField === 'from' && (
                                <TouchableOpacity style={styles.suggestionItem} onPress={handleCurrentLocation}>
                                    {isLocating ? <ActivityIndicator size="small" color={theme.success} /> : <Ionicons name="navigate-circle" size={20} color={theme.success} />}
                                    <Text style={[styles.suggestionText, { color: theme.success, fontWeight: 'bold' }]}>{isLocating ? "Locating..." : "Use Current Location"}</Text>
                                </TouchableOpacity>
                            )}
                            {suggestions.map((item, index) => (
                                <TouchableOpacity key={index} style={styles.suggestionItem} onPress={() => selectLocation(item)}>
                                    <Ionicons name="location-outline" size={18} color={theme.sub} />
                                    <Text style={[styles.suggestionText, { color: theme.text }]} numberOfLines={1}>{item.display_name}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                    <TouchableOpacity style={[styles.searchBtn, { backgroundColor: theme.primary }]} onPress={() => handleSearch(filterType)}>
                        {loading ? <ActivityIndicator color="white" /> : <Text style={styles.searchBtnText}>Search Rides</Text>}
                    </TouchableOpacity>
                </View>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}><Ionicons name="search" size={60} color={theme.primary} /></Animated.View>
                        <Text style={{ color: theme.sub, marginTop: 15 }}>Scanning 15km radius...</Text>
                    </View>
                ) : (
                    <FlatList data={rides} keyExtractor={(item) => item.id} renderItem={renderRideCard} contentContainerStyle={{ padding: 20, paddingBottom: 100 }} ListEmptyComponent={!searched ? (<View style={styles.emptyState}><Ionicons name="map-outline" size={80} color={theme.border} /><Text style={[styles.emptyText, { color: theme.sub, marginTop: 20 }]}>Where do you want to go?</Text><Text style={[styles.emptySub, { color: theme.sub }]}>Enter a location to find rides.</Text></View>) : (<View style={styles.emptyState}><Ionicons name="search" size={60} color={theme.border} /><Text style={[styles.emptyText, { color: theme.sub }]}>No rides found nearby.</Text><Text style={[styles.emptySub, { color: theme.sub }]}>Try adjusting your search.</Text></View>)} />
                )}
            </KeyboardAvoidingView>

            <BookingSuccessAnimation 
                visible={showSuccess} 
                type={bookedType} 
                onFinish={() => { setShowSuccess(false); navigation.navigate('ActivityScreen', { isDarkMode }); }} 
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 15 },
    backBtn: { padding: 10, borderRadius: 12, marginRight: 15 },
    headerTitle: { fontSize: 24, fontWeight: 'bold' },
    filterRow: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 15, gap: 10 },
    filterChip: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20 },
    searchContainer: { marginHorizontal: 20, borderRadius: 16, borderWidth: 1, padding: 5, marginBottom: 10, zIndex: 10, elevation: 10 },
    suggestionList: { position: 'absolute', top: 110, left: 0, right: 0, borderWidth: 1, borderRadius: 12, maxHeight: 200, zIndex: 9999, elevation: 1000, overflow:'hidden' },
    inputRow: { flexDirection: 'row', alignItems: 'center', padding: 15, gap: 10 },
    input: { flex: 1, fontSize: 16, fontWeight: '600' },
    divider: { height: 1, marginLeft: 45 },
    searchBtn: { borderRadius: 12, margin: 10, padding: 15, alignItems: 'center' },
    searchBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
    suggestionItem: { padding: 15, borderBottomWidth: 0.5, borderBottomColor: '#eee', flexDirection: 'row', alignItems: 'center', gap: 10 },
    suggestionText: { fontSize: 14, flex: 1 },
    card: { borderRadius: 16, borderWidth: 1, marginBottom: 15, overflow: 'hidden' },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 15, paddingBottom: 5 },
    badge: { backgroundColor: 'rgba(93, 95, 239, 0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
    badgeText: { color: '#5D5FEF', fontSize: 12, fontWeight: 'bold' },
    price: { fontSize: 18, fontWeight: 'bold' },
    routeContainer: { flexDirection: 'row', padding: 15, paddingTop: 10 },
    timeline: { alignItems: 'center', width: 20, marginRight: 10, paddingTop: 5 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    line: { width: 2, height: 25, marginVertical: 2 },
    locations: { flex: 1, justifyContent: 'space-between', height: 50 },
    locText: { fontSize: 16, fontWeight: '600' },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, backgroundColor: 'rgba(0,0,0,0.02)' },
    iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    vehicleName: { fontWeight: 'bold', fontSize: 14 },
    bookBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
    bookText: { color: 'white', fontWeight: 'bold', fontSize: 12 },
    emptyState: { alignItems: 'center', marginTop: 50 },
    emptyText: { fontSize: 18, fontWeight: 'bold', marginTop: 20 },
    emptySub: { marginTop: 10, fontSize: 14 },
    loadingContainer: { alignItems: 'center', marginTop: 80 }
});