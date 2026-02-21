import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, StyleSheet, TouchableOpacity, FlatList, 
    SafeAreaView, StatusBar, ActivityIndicator, LayoutAnimation, 
    UIManager, Platform, Modal, Animated, Alert, Linking, ScrollView, Dimensions
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

const THEMES = {
    light: { bg: '#F8F9FA', text: '#1A1A2E', card: '#FFFFFF', input: '#F1F3F5', border: '#E0E0E0', sub: '#666', primary: '#5D5FEF', passenger: '#00C853', danger: '#FF3B30' },
    dark: { bg: '#050511', text: '#FFFFFF', card: '#151525', input: '#1F1F2E', border: '#232333', sub: '#AAA', primary: '#5D5FEF', passenger: '#00E676', danger: '#FF453A' }
};

export default function ActivityScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [activeTab, setActiveTab] = useState('upcoming');
    const [loading, setLoading] = useState(true);
    const [rides, setRides] = useState({ upcoming: [], past: [] });
    
    const [selectedRide, setSelectedRide] = useState(null);
    const [realContact, setRealContact] = useState(null);
    const slideAnim = useRef(new Animated.Value(500)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (loading) {
            Animated.loop(Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true })
            ])).start();
        } else { pulseAnim.setValue(1); }
    }, [loading]);

    useEffect(() => { fetchActivity(); }, []);

    const fetchActivity = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: driverRides } = await supabase.from('rides').select('*').eq('driver_id', user.id);
            const { data: passengerBookings } = await supabase.from('bookings').select('id, status, created_at, ride:rides(*)').eq('passenger_id', user.id);

            const passengerRides = (passengerBookings || []).map(b => ({
                ...b.ride, booking_id: b.id, booking_status: b.status
            })).filter(r => r != null);

            const allActivity = [
                ...(driverRides || []).map(r => ({ ...r, role: 'driver' })),
                ...(passengerRides || []).map(r => ({ ...r, role: 'passenger' }))
            ];

            allActivity.sort((a, b) => new Date(a.departure_time) - new Date(b.departure_time));

            const now = new Date();
            const upcoming = [];
            const past = [];

            allActivity.forEach(ride => {
                const rideDate = new Date(ride.departure_time);
                const isBike = ride.total_seats === 1;
                const effectiveSeats = isBike ? 1 : (ride.total_seats || 3);
                ride.displayPrice = Math.round((ride.total_fuel_cost || 0) / (effectiveSeats + 1));

                if (ride.status === 'cancelled' || ride.booking_status === 'cancelled' || ride.status === 'completed' || rideDate < now) {
                    past.push(ride);
                } else {
                    upcoming.push(ride);
                }
            });

            setRides({ upcoming, past: past.reverse() }); 
        } catch (error) { console.error("Error fetching activity:", error); } 
        finally { setLoading(false); }
    };

    const switchTab = (tab) => {
        if (activeTab === tab) return;
        Haptics.selectionAsync();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setActiveTab(tab);
    };

    const openRideDetails = async (ride) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setSelectedRide(ride);
        setRealContact(null); 

        try {
            if (ride.role === 'passenger') {
                const { data } = await supabase.from('profiles').select('full_name, phone_number').eq('id', ride.driver_id).single();
                if (data) setRealContact(data);
            } else {
                const { data: bookings } = await supabase.from('bookings').select('passenger_id').eq('ride_id', ride.id).eq('status', 'Confirmed').limit(1);
                if (bookings && bookings.length > 0) {
                    const { data } = await supabase.from('profiles').select('full_name, phone_number').eq('id', bookings[0].passenger_id).single();
                    if (data) setRealContact(data);
                }
            }
        } catch (e) { console.log("Error fetching contact details"); }

        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true })
        ]).start();
    };

    const closeRideDetails = () => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
            Animated.spring(slideAnim, { toValue: 500, friction: 8, useNativeDriver: true })
        ]).start(() => setSelectedRide(null));
    };

    const handleCancelRide = () => {
        Alert.alert("Cancel Ride?", "Are you sure you want to cancel this trip?", [
            { text: "Keep Trip", style: "cancel" },
            { 
                text: "Yes, Cancel", style: "destructive", 
                onPress: async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    try {
                        if(selectedRide.role === 'driver') {
                            await supabase.from('rides').update({ status: 'cancelled' }).eq('id', selectedRide.id);
                        } else {
                            await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', selectedRide.booking_id);
                        }
                        closeRideDetails();
                        fetchActivity(); 
                    } catch (err) { Alert.alert("Error", "Could not cancel ride."); }
                } 
            }
        ]);
    };

    // 🟢 SWIPE TO DELETE LOGIC
    const handleSwipeDelete = (ride) => {
        if (ride.status === 'completed') {
            Alert.alert("Cannot Delete", "Completed rides cannot be deleted because they are linked to your Wallet earnings and savings.");
            return;
        }

        Alert.alert("Remove Ride", "Remove this cancelled/expired ride from your history?", [
            { text: "Cancel", style: "cancel" },
            { 
                text: "Delete", style: "destructive", 
                onPress: async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    try {
                        // Instant UI Update
                        setRides(prev => ({
                            ...prev,
                            past: prev.past.filter(r => r.id !== ride.id || r.booking_id !== ride.booking_id)
                        }));

                        // Delete from DB (Only allowed for cancelled rides to prevent wallet bugs)
                        if (ride.role === 'driver') {
                            await supabase.from('rides').delete().eq('id', ride.id);
                        } else {
                            await supabase.from('bookings').delete().eq('id', ride.booking_id);
                        }
                    } catch (err) { Alert.alert("Error", "Could not remove ride."); }
                } 
            }
        ]);
    };

    const callUser = () => {
        Haptics.selectionAsync();
        if (realContact && realContact.phone_number) { Linking.openURL(`tel:${realContact.phone_number}`); } 
        else { Alert.alert("No Number", "The user hasn't added a phone number to their profile yet."); }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '';
        const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        return new Date(dateString).toLocaleDateString('en-IN', options);
    };

    const renderRideCard = ({ item }) => {
        const isPast = activeTab === 'past';
        const isCancelled = item.status === 'cancelled' || item.booking_status === 'cancelled';
        const isDriver = item.role === 'driver';

        return (
            <View style={{ marginBottom: 15 }}>
                {/* 🟢 IOS-STYLE SWIPE SCROLL TRICK */}
                <ScrollView 
                    horizontal 
                    showsHorizontalScrollIndicator={false} 
                    pagingEnabled={true}
                    snapToInterval={width}
                    decelerationRate="fast"
                    bounces={true}
                    contentContainerStyle={{ alignItems: 'center' }}
                >
                    {/* MAIN CARD */}
                    <TouchableOpacity 
                        style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, opacity: isCancelled ? 0.6 : 1, width: width - 40, marginHorizontal: 20 }]} 
                        onPress={() => openRideDetails(item)} 
                        activeOpacity={0.9}
                    >
                        <View style={[styles.accentStrip, { backgroundColor: isDriver ? theme.primary : theme.passenger }]} />
                        <View style={styles.cardHeader}>
                            <Text style={[styles.dateText, { color: theme.text }]}>{formatDate(item.departure_time)}</Text>
                            {isCancelled ? (
                                <View style={[styles.badge, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}><Text style={[styles.badgeText, { color: theme.danger }]}>Cancelled</Text></View>
                            ) : isPast ? (
                                <View style={[styles.badge, { backgroundColor: theme.input }]}><Text style={[styles.badgeText, { color: theme.sub }]}>Completed</Text></View>
                            ) : (
                                <View style={[styles.badge, { backgroundColor: 'rgba(93, 95, 239, 0.1)' }]}><Text style={[styles.badgeText, { color: theme.primary }]}>Upcoming</Text></View>
                            )}
                        </View>
                        <View style={styles.routeContainer}>
                            <View style={styles.routeTimeline}>
                                <View style={[styles.dot, { borderColor: theme.text }]} />
                                <View style={[styles.line, { backgroundColor: theme.border }]} />
                                <View style={[styles.square, { backgroundColor: theme.text }]} />
                            </View>
                            <View style={styles.routeTextContainer}>
                                <Text style={[styles.cityText, { color: theme.text }]} numberOfLines={1}>{item.origin_text || item.origin}</Text>
                                <View style={{height: 20}} />
                                <Text style={[styles.cityText, { color: theme.text }]} numberOfLines={1}>{item.dest_text || item.destination}</Text>
                            </View>
                        </View>
                        <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                            <View style={{flexDirection: 'row', alignItems: 'center'}}>
                                {isDriver ? <MaterialCommunityIcons name="steering" size={18} color={theme.primary} /> : <MaterialCommunityIcons name="seat-passenger" size={18} color={theme.passenger} />}
                                <Text style={[styles.roleText, { color: isDriver ? theme.primary : theme.passenger }]}>{isDriver ? "You're driving" : "You're riding"}</Text>
                            </View>
                            <Text style={[styles.priceText, { color: theme.text }]}>₹{item.displayPrice}</Text>
                        </View>
                    </TouchableOpacity>

                    {/* 🔴 HIDDEN DELETE BUTTON (Reveals on swipe left) */}
                    <View style={{ width: 80, height: '100%', paddingRight: 20 }}>
                        <TouchableOpacity 
                            style={[styles.deleteBtn, { backgroundColor: theme.danger }]} 
                            onPress={() => handleSwipeDelete(item)}
                        >
                            <Ionicons name="trash" size={28} color="#FFF" />
                        </TouchableOpacity>
                    </View>

                </ScrollView>
            </View>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            
            <View style={[styles.header, { backgroundColor: theme.bg, paddingTop: STATUS_BAR_HEIGHT + 10 }]}>
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: theme.text }]}>Your Activity</Text>
                <View style={{width: 28}} />
            </View>

            <View style={styles.tabContainer}>
                <View style={[styles.tabSegment, { backgroundColor: theme.input }]}>
                    <TouchableOpacity style={[styles.tab, activeTab === 'upcoming' && [styles.activeTab, { backgroundColor: theme.primary, shadowColor: theme.primary }]]} onPress={() => switchTab('upcoming')}>
                        <Text style={[styles.tabText, { color: activeTab === 'upcoming' ? '#FFF' : theme.sub }]}>Upcoming</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.tab, activeTab === 'past' && [styles.activeTab, { backgroundColor: theme.primary, shadowColor: theme.primary }]]} onPress={() => switchTab('past')}>
                        <Text style={[styles.tabText, { color: activeTab === 'past' ? '#FFF' : theme.sub }]}>Past Rides</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {loading ? (
                <View style={styles.center}>
                    <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                        <Ionicons name="time" size={60} color={theme.primary} />
                    </Animated.View>
                    <Text style={{ color: theme.sub, marginTop: 15, fontSize: 16, fontWeight: '600' }}>Loading Activity...</Text>
                </View>
            ) : (
                <FlatList
                    data={activeTab === 'upcoming' ? rides.upcoming : rides.past}
                    keyExtractor={item => item.id.toString() + (item.booking_id || '')}
                    renderItem={renderRideCard}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <View style={[styles.emptyIconBg, { backgroundColor: theme.input }]}><Ionicons name="ticket-outline" size={50} color={theme.sub} /></View>
                            <Text style={[styles.emptyTitle, { color: theme.text }]}>No {activeTab} rides</Text>
                            <Text style={[styles.emptySub, { color: theme.sub }]}>When you book or offer a ride, it will show up here.</Text>
                            {activeTab === 'upcoming' && (
                                <TouchableOpacity style={[styles.emptyBtn, { backgroundColor: theme.primary }]} onPress={() => navigation.navigate('FindRide', { isDarkMode })}>
                                    <Text style={styles.emptyBtnText}>Find a Ride</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    }
                />
            )}

            {/* MODAL / BOARDING PASS REMAINS EXACTLY THE SAME */}
            {selectedRide && (
                <Modal transparent visible={true} animationType="none" onRequestClose={closeRideDetails}>
                    <Animated.View style={[styles.modalOverlay, { opacity: fadeAnim }]}>
                        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={closeRideDetails} />
                        
                        <Animated.View style={[styles.bottomSheet, { backgroundColor: theme.bg, transform: [{ translateY: slideAnim }] }]}>
                            <View style={styles.handleContainer}><View style={[styles.handle, { backgroundColor: theme.sub }]} /></View>
                            <Text style={[styles.modalTitle, { color: theme.text }]}>Trip Overview</Text>

                            <View style={[styles.ticketCard, { backgroundColor: theme.card }]}>
                                <Text style={[styles.modalDate, { color: theme.primary }]}>{formatDate(selectedRide.departure_time)}</Text>
                                <View style={styles.ticketRoute}>
                                    <View style={styles.ticketDot} />
                                    <Text style={[styles.ticketCity, { color: theme.text }]} numberOfLines={1}>{selectedRide.origin_text || selectedRide.origin}</Text>
                                </View>
                                <View style={[styles.ticketLine, { borderLeftColor: theme.border }]} />
                                <View style={styles.ticketRoute}>
                                    <View style={[styles.ticketDot, { backgroundColor: theme.text, borderWidth: 0 }]} />
                                    <Text style={[styles.ticketCity, { color: theme.text }]} numberOfLines={1}>{selectedRide.dest_text || selectedRide.destination}</Text>
                                </View>
                                <View style={styles.dashedDivider}>
                                    <View style={[styles.notchLeft, { backgroundColor: theme.bg }]} />
                                    <Text style={{color: theme.border}} numberOfLines={1}>- - - - - - - - - - - - - - - - - - - - - - - - - -</Text>
                                    <View style={[styles.notchRight, { backgroundColor: theme.bg }]} />
                                </View>
                                <View style={styles.ticketStats}>
                                    <View><Text style={[styles.detailLabel, { color: theme.sub }]}>Price</Text><Text style={[styles.detailValue, { color: theme.text }]}>₹{selectedRide.displayPrice}</Text></View>
                                    <View><Text style={[styles.detailLabel, { color: theme.sub }]}>Role</Text><Text style={[styles.detailValue, { color: selectedRide.role === 'driver' ? theme.primary : theme.passenger }]}>{selectedRide.role === 'driver' ? 'Driver' : 'Passenger'}</Text></View>
                                    <View><Text style={[styles.detailLabel, { color: theme.sub }]}>Seats</Text><Text style={[styles.detailValue, { color: theme.text }]}>{selectedRide.role === 'driver' ? `${(selectedRide.total_seats || 3) - (selectedRide.seats_booked || 0)} Left` : `1 Booked`}</Text></View>
                                </View>
                            </View>

                            {selectedRide.role === 'driver' ? (
                                <View style={{marginTop: 20, paddingHorizontal: 25}}>
                                    <Text style={[styles.sectionTitle, { color: theme.text }]}>Passengers</Text>
                                    {selectedRide.seats_booked > 0 || (selectedRide.total_seats === 1 && selectedRide.seats_booked >= 0) ? ( 
                                        <View style={[styles.passengerCard, { backgroundColor: theme.card }]}>
                                            <View style={{flexDirection: 'row', alignItems: 'center'}}>
                                                <View style={[styles.avatar, { backgroundColor: theme.primary }]}><Text style={{color:'white', fontWeight:'bold'}}>{realContact?.full_name?.charAt(0) || 'P'}</Text></View>
                                                <View style={{marginLeft: 12}}>
                                                    <Text style={[styles.pName, { color: theme.text }]}>{realContact?.full_name || 'Passenger Booked'}</Text>
                                                    <Text style={[styles.pSeats, { color: theme.sub }]}>Confirmed</Text>
                                                </View>
                                            </View>
                                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                                <TouchableOpacity style={[styles.callBtn, { backgroundColor: 'rgba(93, 95, 239, 0.1)' }]} onPress={() => { closeRideDetails(); navigation.navigate('ChatScreen', { rideId: selectedRide.id, driverName: realContact?.full_name || "Passenger", isDarkMode }); }}>
                                                    <Ionicons name="chatbubbles" size={20} color={theme.primary} />
                                                </TouchableOpacity>
                                                <TouchableOpacity style={[styles.callBtn, { backgroundColor: 'rgba(0, 200, 83, 0.1)' }]} onPress={callUser}>
                                                    <Ionicons name="call" size={20} color="#00C853" />
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    ) : (
                                        <Text style={{color: theme.sub, marginTop: 5, fontSize: 14}}>No bookings yet.</Text>
                                    )}
                                </View>
                            ) : (
                                <View style={{marginTop: 20, paddingHorizontal: 25}}>
                                    <Text style={[styles.sectionTitle, { color: theme.text }]}>Your Driver</Text>
                                    <View style={[styles.passengerCard, { backgroundColor: theme.card }]}>
                                        <View style={{flexDirection: 'row', alignItems: 'center'}}>
                                            <View style={[styles.avatar, { backgroundColor: theme.passenger }]}><Ionicons name="car" size={20} color="white" /></View>
                                            <View style={{marginLeft: 12}}>
                                                <Text style={[styles.pName, { color: theme.text }]}>{realContact?.full_name || 'Driver'}</Text>
                                                <Text style={[styles.pSeats, { color: theme.sub }]}>Vehicle Details</Text>
                                            </View>
                                        </View>
                                        <View style={{ flexDirection: 'row', gap: 10 }}>
                                            <TouchableOpacity style={[styles.callBtn, { backgroundColor: 'rgba(93, 95, 239, 0.1)' }]} onPress={() => { closeRideDetails(); navigation.navigate('ChatScreen', { rideId: selectedRide.id, driverName: realContact?.full_name || "Driver", isDarkMode }); }}>
                                                <Ionicons name="chatbubbles" size={20} color={theme.primary} />
                                            </TouchableOpacity>
                                            <TouchableOpacity style={[styles.callBtn, { backgroundColor: 'rgba(0, 200, 83, 0.1)' }]} onPress={callUser}>
                                                <Ionicons name="call" size={20} color="#00C853" />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            )}
                            {activeTab === 'upcoming' && selectedRide.status !== 'cancelled' && selectedRide.booking_status !== 'cancelled' && (
                                <TouchableOpacity style={[styles.cancelBtn, { borderColor: theme.danger }]} onPress={handleCancelRide}>
                                    <Text style={[styles.cancelText, { color: theme.danger }]}>Cancel Trip</Text>
                                </TouchableOpacity>
                            )}
                        </Animated.View>
                    </Animated.View>
                </Modal>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'center' },
    backBtn: { marginRight: 15, padding: 5 },
    title: { fontSize: 24, fontWeight: '800' },
    tabContainer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 15 },
    tabSegment: { flexDirection: 'row', borderRadius: 16, padding: 5 },
    tab: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
    activeTab: { elevation: 4, shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
    tabText: { fontWeight: '700', fontSize: 14 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', marginBottom: 50 },
    listContent: { paddingBottom: 40, paddingTop: 10 }, 
    emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
    emptyIconBg: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    emptyTitle: { fontSize: 20, fontWeight: '800', marginBottom: 8 },
    emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 30 },
    emptyBtn: { paddingHorizontal: 30, paddingVertical: 15, borderRadius: 20, elevation: 4 },
    emptyBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
    
    // Swipeable Card Adjustments
    card: { borderRadius: 20, borderWidth: 1, padding: 20, paddingLeft: 24, elevation: 5, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 15, shadowOffset: { width: 0, height: 5 }, overflow: 'hidden' },
    deleteBtn: { flex: 1, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    
    accentStrip: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    dateText: { fontSize: 15, fontWeight: '700' },
    badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
    badgeText: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
    routeContainer: { flexDirection: 'row', marginBottom: 20 },
    routeTimeline: { width: 20, alignItems: 'center', marginRight: 15 },
    dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3 },
    line: { width: 2, height: 25, marginVertical: 2 },
    square: { width: 10, height: 10, borderRadius: 2 },
    routeTextContainer: { flex: 1, justifyContent: 'space-between' },
    cityText: { fontSize: 16, fontWeight: '600' },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 15, borderTopWidth: 1 },
    roleText: { marginLeft: 8, fontSize: 13, fontWeight: '700' },
    priceText: { fontSize: 16, fontWeight: '800' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    bottomSheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingBottom: 40, minHeight: '60%' },
    handleContainer: { alignItems: 'center', paddingVertical: 15 },
    handle: { width: 40, height: 5, borderRadius: 3, opacity: 0.3 },
    modalTitle: { fontSize: 24, fontWeight: '800', paddingHorizontal: 25, marginBottom: 20 },
    ticketCard: { marginHorizontal: 20, borderRadius: 20, padding: 20, elevation: 10, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } },
    modalDate: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 15 },
    ticketRoute: { flexDirection: 'row', alignItems: 'center' },
    ticketDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: '#5D5FEF', marginRight: 15 },
    ticketCity: { fontSize: 16, fontWeight: '700' },
    ticketLine: { height: 20, borderLeftWidth: 2, marginLeft: 5, marginVertical: 5 },
    dashedDivider: { flexDirection: 'row', alignItems: 'center', marginVertical: 20, position: 'relative', overflow: 'hidden' },
    notchLeft: { position: 'absolute', left: -30, width: 20, height: 20, borderRadius: 10, zIndex: 10 },
    notchRight: { position: 'absolute', right: -30, width: 20, height: 20, borderRadius: 10, zIndex: 10 },
    ticketStats: { flexDirection: 'row', justifyContent: 'space-between' },
    detailLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4, textTransform: 'uppercase' },
    detailValue: { fontSize: 16, fontWeight: '800' },
    sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 15 },
    passengerCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderRadius: 16, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5 },
    avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    pName: { fontSize: 15, fontWeight: '700' },
    pSeats: { fontSize: 12, marginTop: 2 },
    callBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    cancelBtn: { marginHorizontal: 25, marginTop: 30, padding: 16, borderRadius: 16, borderWidth: 2, alignItems: 'center', borderStyle: 'dashed' },
    cancelText: { fontSize: 16, fontWeight: '800' }
});