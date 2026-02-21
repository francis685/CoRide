import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, SafeAreaView, StatusBar, ActivityIndicator, Alert } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import * as Haptics from 'expo-haptics';

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93', border: '#E0E0E0', primary: '#5D5FEF', danger: '#FF3B30' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', border: '#232333', primary: '#5D5FEF', danger: '#FF453A' }
};

export default function MyVehiclesScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);

    useFocusEffect(
        useCallback(() => { fetchVehicles(); }, [])
    );

    const fetchVehicles = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const { data } = await supabase.from('vehicles').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
            setVehicles(data || []);
        } catch (error) { console.error(error); } finally { setLoading(false); }
    };

    const deleteVehicle = (id) => {
        Alert.alert("Remove Vehicle", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                await supabase.from('vehicles').delete().eq('id', id);
                fetchVehicles();
            }}
        ]);
    };

    const renderItem = ({ item }) => (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.cardHeader}>
                <MaterialCommunityIcons name={item.type === 'Bike' ? 'motorbike' : 'car'} size={28} color={theme.primary} />
                <View style={{ flex: 1, marginLeft: 15 }}>
                    <Text style={[styles.vName, { color: theme.text }]}>{item.model}</Text>
                    <Text style={[styles.vPlate, { color: theme.sub }]}>{item.plate_number} • {item.color}</Text>
                </View>
                <TouchableOpacity onPress={() => deleteVehicle(item.id)}>
                    <Ionicons name="trash-outline" size={22} color={theme.danger} />
                </TouchableOpacity>
            </View>
            <View style={[styles.statusBox, { backgroundColor: item.verification_status === 'Verified' ? 'rgba(0,200,83,0.1)' : 'rgba(255,204,0,0.1)' }]}>
                <Text style={{ color: item.verification_status === 'Verified' ? '#00C853' : '#FFCC00', fontWeight: 'bold', fontSize: 12 }}>
                    Status: {item.verification_status}
                </Text>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={28} color={theme.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>My Vehicles</Text>
                <View style={{ width: 28 }} />
            </View>

            {loading ? <ActivityIndicator size="large" color={theme.primary} style={{marginTop: 50}} /> : (
                <FlatList
                    data={vehicles}
                    keyExtractor={item => item.id}
                    renderItem={renderItem}
                    contentContainerStyle={{ padding: 20 }}
                    ListEmptyComponent={<Text style={{color: theme.sub, textAlign: 'center', marginTop: 50}}>No vehicles added yet.</Text>}
                />
            )}

            <TouchableOpacity style={[styles.addBtn, { backgroundColor: theme.primary }]} onPress={() => navigation.navigate('AddVehicle', { isDarkMode })}>
                <Ionicons name="add" size={24} color="white" />
                <Text style={styles.addBtnText}>Add New Vehicle</Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10 },
    headerTitle: { fontSize: 20, fontWeight: 'bold' },
    card: { borderRadius: 16, borderWidth: 1, marginBottom: 15, overflow: 'hidden' },
    cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 20 },
    vName: { fontSize: 18, fontWeight: 'bold' },
    vPlate: { fontSize: 14, marginTop: 4 },
    statusBox: { padding: 12, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(150,150,150,0.2)' },
    addBtn: { flexDirection: 'row', position: 'absolute', bottom: 30, alignSelf: 'center', paddingVertical: 15, paddingHorizontal: 25, borderRadius: 30, elevation: 5, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10 },
    addBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16, marginLeft: 8 }
}); 