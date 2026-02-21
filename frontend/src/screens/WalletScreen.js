import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
    View, Text, StyleSheet, TouchableOpacity, FlatList, 
    SafeAreaView, StatusBar, Animated, Platform 
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93', border: '#E0E0E0', primary: '#5D5FEF', success: '#00C853', danger: '#FF3B30', input: '#F1F3F5', blue: '#007AFF' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', border: '#232333', primary: '#5D5FEF', success: '#00E676', danger: '#FF453A', input: '#1F1F2E', blue: '#0A84FF' }
};

export default function WalletScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState([]);
    const [stats, setStats] = useState({ recovered: 0, saved: 0, kmShared: 0, co2: 0 });

    // 🟢 CUSTOM PULSING ANIMATION (Replaces ugly Android spinner)
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (loading) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true })
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [loading]);

    useFocusEffect(
        useCallback(() => {
            fetchImpactData();
        }, [])
    );

    const fetchImpactData = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: driverRides } = await supabase.from('rides').select('id, dest_text, departure_time, total_fuel_cost, total_seats, seats_booked, distance_km, status').eq('driver_id', user.id).eq('status', 'completed'); 
            const { data: passengerBookings } = await supabase.from('bookings').select('id, created_at, ride:rides(dest_text, departure_time, total_fuel_cost, total_seats, distance_km, status)').eq('passenger_id', user.id);

            let totalRecovered = 0; let totalSaved = 0; let totalKmShared = 0; let totalCO2 = 0; let history = [];

            (driverRides || []).forEach(ride => {
                const distance = parseFloat(ride.distance_km) || 5;
                const effectiveSeats = ride.total_seats || 3;
                const pricePerSeat = Math.round(ride.total_fuel_cost / (effectiveSeats + 1));
                const recovered = pricePerSeat * (ride.seats_booked || 0);
                totalRecovered += recovered;
                
                if (ride.seats_booked > 0) {
                    totalKmShared += distance;
                    totalCO2 += (distance * (ride.seats_booked) * 0.2);
                }
                
                if (recovered > 0) {
                    history.push({ id: 'earn_' + ride.id, type: 'earned', amount: recovered, title: `Drove to ${ride.dest_text.split(',')[0]}`, subtitle: 'Received fuel split', date: new Date(ride.departure_time) });
                }
            });

            (passengerBookings || []).forEach(b => {
                if (!b.ride) return;
                const distance = parseFloat(b.ride.distance_km) || 5;
                const effectiveSeats = b.ride.total_seats || 3;
                const pricePaid = Math.round(b.ride.total_fuel_cost / (effectiveSeats + 1));
                const estimatedCabCost = Math.round(distance * 15);
                let savedOnThisRide = estimatedCabCost - pricePaid;
                if (savedOnThisRide < 0) savedOnThisRide = Math.round(distance * 5); 
                
                if (b.ride.status === 'completed') {
                    totalSaved += savedOnThisRide;
                    totalKmShared += distance;
                    totalCO2 += (distance * 0.2);
                }
                history.push({ id: 'paid_' + b.id, type: 'paid', amount: pricePaid, title: `Rode to ${b.ride.dest_text.split(',')[0]}`, subtitle: 'Contributed to fuel', date: new Date(b.created_at) });
            });

            history.sort((a, b) => b.date - a.date);
            history = history.map(item => ({ ...item, dateStr: item.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }));

            setStats({ recovered: totalRecovered, saved: totalSaved, kmShared: Math.round(totalKmShared), co2: totalCO2.toFixed(1) });
            setTransactions(history);

        } catch (error) { console.error("Error fetching impact data:", error); } 
        finally { setLoading(false); }
    };

    const renderTransaction = ({ item }) => {
        const isEarned = item.type === 'earned';
        return (
            <View style={[styles.transactionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={[styles.iconBox, { backgroundColor: isEarned ? 'rgba(0, 200, 83, 0.1)' : theme.input }]}>
                    <Ionicons name={isEarned ? "arrow-down" : "arrow-up"} size={20} color={isEarned ? theme.success : theme.sub} />
                </View>
                <View style={styles.txDetails}>
                    <Text style={[styles.txTitle, { color: theme.text }]} numberOfLines={1}>{item.title}</Text>
                    <Text style={[styles.txDate, { color: theme.sub }]}>{item.subtitle} • {item.dateStr}</Text>
                </View>
                <Text style={[styles.txAmount, { color: isEarned ? theme.success : theme.text }]}>
                    {isEarned ? '+' : '-'} ₹{item.amount}
                </Text>
            </View>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
            
            <View style={[styles.header, { borderBottomColor: theme.border, paddingTop: STATUS_BAR_HEIGHT + 15 }]}>
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }} style={styles.backBtn}> 
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Wallet & Impact</Text>
                <View style={{ width: 28 }} />
            </View>

            {loading ? (
                <View style={styles.loader}>
                    <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                        <Ionicons name="wallet" size={60} color={theme.primary} />
                    </Animated.View>
                    <Text style={{ color: theme.sub, marginTop: 15, fontSize: 16, fontWeight: '600' }}>Fetching Impact Data...</Text>
                </View>
            ) : (
                <FlatList
                    data={transactions}
                    keyExtractor={item => item.id}
                    showsVerticalScrollIndicator={false}
                    ListHeaderComponent={
                        <View style={styles.dashboard}>
                            <View style={styles.gridRow}>
                                <View style={[styles.gridCard, { backgroundColor: theme.primary }]}>
                                    <MaterialCommunityIcons name="gas-station" size={24} color="rgba(255,255,255,0.7)" />
                                    <Text style={styles.gridValueWhite}>₹{stats.recovered}</Text>
                                    <Text style={styles.gridLabelWhite}>Fuel Recovered</Text>
                                </View>
                                <View style={[styles.gridCard, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
                                    <Ionicons name="wallet" size={24} color={theme.success} />
                                    <Text style={[styles.gridValue, { color: theme.text }]}>₹{stats.saved}</Text>
                                    <Text style={[styles.gridLabel, { color: theme.sub }]}>Money Saved</Text>
                                </View>
                            </View>

                            <View style={styles.gridRow}>
                                <View style={[styles.gridCard, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
                                    <Ionicons name="map" size={24} color={theme.blue} />
                                    <Text style={[styles.gridValue, { color: theme.text }]}>{stats.kmShared} km</Text>
                                    <Text style={[styles.gridLabel, { color: theme.sub }]}>Shared Distance</Text>
                                </View>
                                <View style={[styles.gridCard, { backgroundColor: 'rgba(0, 200, 83, 0.1)' }]}>
                                    <Ionicons name="leaf" size={24} color={theme.success} />
                                    <Text style={[styles.gridValue, { color: theme.success }]}>{stats.co2} kg</Text>
                                    <Text style={[styles.gridLabel, { color: theme.success, opacity: 0.8 }]}>CO₂ Prevented</Text>
                                </View>
                            </View>
                            <Text style={[styles.sectionTitle, { color: theme.text }]}>Cost Sharing History</Text>
                        </View>
                    }
                    renderItem={renderTransaction}
                    contentContainerStyle={{ padding: 20, paddingBottom: Platform.OS === 'android' ? 40 : 20 }}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Ionicons name="receipt-outline" size={60} color={theme.border} />
                            <Text style={{ color: theme.sub, marginTop: 15, fontSize: 16 }}>No cost-sharing history yet.</Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15, borderBottomWidth: 1 },
    backBtn: { padding: 5, marginLeft: -5 },
    headerTitle: { fontSize: 22, fontWeight: '800' },
    loader: { flex: 1, justifyContent: 'center', alignItems: 'center', marginBottom: 50 },
    dashboard: { marginBottom: 20 },
    gridRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
    gridCard: { flex: 1, padding: 18, borderRadius: 20, marginHorizontal: 6, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10 },
    gridValueWhite: { color: 'white', fontSize: 24, fontWeight: '900', marginTop: 10 },
    gridLabelWhite: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700', marginTop: 4 },
    gridValue: { fontSize: 24, fontWeight: '900', marginTop: 10 },
    gridLabel: { fontSize: 12, fontWeight: '700', marginTop: 4 },
    sectionTitle: { fontSize: 18, fontWeight: '800', marginTop: 15, marginBottom: 15, marginLeft: 5 },
    transactionCard: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
    iconBox: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
    txDetails: { flex: 1 },
    txTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
    txDate: { fontSize: 12 },
    txAmount: { fontSize: 16, fontWeight: '900' },
    emptyState: { alignItems: 'center', marginTop: 40 }
});