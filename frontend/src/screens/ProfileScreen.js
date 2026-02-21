import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TouchableOpacity, StyleSheet, Dimensions, 
    ScrollView, StatusBar, Alert, Modal, TextInput, ActivityIndicator,
    Animated, Image 
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';

const THEMES = {
    light: {
        bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93',
        border: '#E0E0E0', iconBg: '#F0F0F0', primary: '#5D5FEF'
    },
    dark: {
        bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899',
        border: '#232333', iconBg: '#1F1F2E', primary: '#5D5FEF'
    }
};

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);

export default function ProfileScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = false } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [profile, setProfile] = useState({ full_name: 'Loading...', phone_number: '', email: '', avatar_url: null });
    const [loading, setLoading] = useState(true);
    const [uploadingImage, setUploadingImage] = useState(false);
    
    const [isEditModalVisible, setIsEditModalVisible] = useState(false);
    const [tempName, setTempName] = useState('');
    const [tempPhone, setTempPhone] = useState('');
    const [saving, setSaving] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(40)).current;

    useEffect(() => {
        fetchProfile();
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true })
        ]).start();
    }, []);

    const fetchProfile = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
            if (data) {
                setProfile({
                    full_name: data.full_name || 'CoRide User',
                    phone_number: data.phone_number || '',
                    email: user.email,
                    avatar_url: data.avatar_url || null
                });
            }
        } catch (error) {
            console.error("Error fetching profile:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleImagePick = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission needed', 'Please grant camera roll permissions to change your avatar.');
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.3, 
                base64: true, 
            });

            if (result.canceled || !result.assets || result.assets.length === 0) return;

            setUploadingImage(true);
            const { data: { user } } = await supabase.auth.getUser();
            const base64File = result.assets[0].base64;
            const filePath = `${user.id}/${Date.now()}.jpg`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, decode(base64File), { contentType: 'image/jpeg' });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl })
                .eq('id', user.id);

            if (updateError) throw updateError;

            setProfile(prev => ({ ...prev, avatar_url: publicUrl }));
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        } catch (error) {
            Alert.alert('Upload Failed', 'There was an issue uploading your avatar.');
        } finally {
            setUploadingImage(false);
        }
    };

    const handleUpdateProfile = async () => {
        if (tempName.trim().length < 2) {
            Alert.alert("Invalid Name", "Please enter a valid name.");
            return;
        }
        if (tempPhone.length > 0 && tempPhone.length < 10) {
            Alert.alert("Invalid Number", "Please enter a valid 10-digit phone number.");
            return;
        }

        setSaving(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const { error } = await supabase.from('profiles').update({ full_name: tempName, phone_number: tempPhone }).eq('id', user.id);
            if (error) throw error;

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setProfile(prev => ({ ...prev, full_name: tempName, phone_number: tempPhone }));
            setIsEditModalVisible(false);
        } catch (error) {
            Alert.alert("Error", "Could not update profile.");
        } finally {
            setSaving(false);
        }
    };

    const handleSignOut = async () => {
        Alert.alert("Sign Out", "Are you sure you want to log out?", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign Out", style: "destructive", onPress: async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                await supabase.auth.signOut();
                navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
            }}
        ]);
    };

    const getInitials = (name) => {
        if (!name || name === 'Loading...') return '';
        const words = name.trim().split(' ');
        if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
        return name.substring(0, 2).toUpperCase();
    };

    const openEditModal = () => {
        setTempName(profile.full_name);
        setTempPhone(profile.phone_number);
        setIsEditModalVisible(true);
    };

    if (loading) {
        return <View style={[styles.container, { backgroundColor: theme.bg, justifyContent: 'center' }]}><ActivityIndicator size="large" color={theme.primary} /></View>;
    }

    return (
        <View style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Settings</Text>
                <View style={{ width: 28 }} />
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
                    
                    <View style={styles.profileSection}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                            <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>{profile.full_name}</Text>
                            <View style={styles.ratingRow}>
                                <Ionicons name="mail" size={14} color={theme.sub} />
                                <Text style={[styles.rating, { color: theme.sub, marginLeft: 5 }]} numberOfLines={1}>{profile.email}</Text>
                            </View>
                            <View style={styles.ratingRow}>
                                <Ionicons name="call" size={14} color={profile.phone_number ? theme.sub : '#FF3B30'} />
                                <Text style={[styles.rating, { color: profile.phone_number ? theme.sub : '#FF3B30', marginLeft: 5 }]}>
                                    {profile.phone_number || "Tap to add phone number"}
                                </Text>
                            </View>
                        </View>
                        
                        <TouchableOpacity style={styles.avatarContainer} onPress={handleImagePick} disabled={uploadingImage}>
                            {uploadingImage ? (
                                <View style={[styles.avatar, { backgroundColor: theme.iconBg }]}>
                                    <ActivityIndicator color={theme.primary} />
                                </View>
                            ) : profile.avatar_url ? (
                                <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
                            ) : (
                                <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
                                    <Text style={styles.avatarText}>{getInitials(profile.full_name)}</Text>
                                </View>
                            )}
                            <View style={[styles.cameraBadge, { backgroundColor: theme.text }]}>
                                <Ionicons name="camera" size={12} color={theme.bg} />
                            </View>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.gridContainer}>
                        {/* 🟢 FULLY WIRED NEW SCREENS */}
                        <BouncyGridButton 
                            icon="car-sport-outline" 
                            label="My Vehicles" 
                            theme={theme} 
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('MyVehiclesScreen', { isDarkMode }); }} 
                        />
                        <BouncyGridButton 
                            icon="wallet-outline" 
                            label="Wallet" 
                            theme={theme} 
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('WalletScreen', { isDarkMode }); }} 
                        />
                        <BouncyGridButton icon="shield-checkmark-outline" label="Safety" theme={theme} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('SafetyScreen', { isDarkMode }); }} />
                        <BouncyGridButton icon="time-outline" label="Activity" theme={theme} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('ActivityScreen', { isDarkMode }); }} />
                    </View>

                    {!profile.phone_number && (
                        <TouchableOpacity style={[styles.banner, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]} onPress={openEditModal}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.bannerTitle, { color: '#FF3B30' }]}>Missing Contact Info</Text>
                                <Text style={[styles.bannerSub, { color: theme.text }]}>Add a phone number so users can contact you.</Text>
                            </View>
                            <Ionicons name="warning" size={30} color="#FF3B30" />
                        </TouchableOpacity>
                    )}

                    <View style={styles.menuList}>
                        <MenuItem icon="person-circle-outline" title="Edit Profile" sub="Update name & contact info" theme={theme} onPress={openEditModal} />
                        
                        <MenuItem icon="help-circle-outline" title="Help & Support" theme={theme} onPress={() => navigation.navigate('HelpScreen', { isDarkMode })} />
                        <MenuItem icon="document-text-outline" title="Terms & Privacy" theme={theme} onPress={() => navigation.navigate('TermsPrivacy', { isDarkMode })} />
                    </View>

                    <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
                        <Text style={styles.logoutText}>Sign out</Text>
                    </TouchableOpacity>

                    <Text style={[styles.version, { color: theme.sub }]}>CoRide v1.0.0 (Pilot)</Text>

                </Animated.View>
            </ScrollView>

            <Modal visible={isEditModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalCard, { backgroundColor: theme.card }]}>
                        <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Profile</Text>
                        <Text style={[styles.modalSub, { color: theme.sub }]}>Update your details below.</Text>
                        
                        <Text style={[styles.inputLabel, { color: theme.text }]}>Full Name</Text>
                        <TextInput style={[styles.input, { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }]} placeholder="e.g. John Doe" placeholderTextColor={theme.sub} value={tempName} onChangeText={setTempName} autoCapitalize="words" />

                        <Text style={[styles.inputLabel, { color: theme.text }]}>Phone Number</Text>
                        <TextInput style={[styles.input, { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }]} placeholder="e.g. 9876543210" placeholderTextColor={theme.sub} keyboardType="phone-pad" value={tempPhone} onChangeText={setTempPhone} maxLength={10} />

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setIsEditModalVisible(false)}>
                                <Text style={[styles.cancelText, { color: theme.sub }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.primary }]} onPress={handleUpdateProfile}>
                                {saving ? <ActivityIndicator color="white" size="small" /> : <Text style={styles.saveText}>Save Details</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const BouncyGridButton = ({ icon, label, theme, onPress }) => {
    const scale = useRef(new Animated.Value(1)).current;
    const onPressIn = () => { Animated.spring(scale, { toValue: 0.9, useNativeDriver: true }).start(); };
    const onPressOut = () => { Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }).start(); };

    return (
        <AnimatedTouchableOpacity activeOpacity={1} onPressIn={onPressIn} onPressOut={onPressOut} onPress={onPress} style={[styles.gridBtn, { backgroundColor: theme.card, transform: [{ scale }] }]}>
            <Ionicons name={icon} size={28} color={theme.text} />
            <Text style={[styles.gridLabel, { color: theme.text }]}>{label}</Text>
        </AnimatedTouchableOpacity>
    );
};

const MenuItem = ({ icon, title, sub, theme, onPress }) => (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
        <View style={styles.menuIconRow}>
            <Ionicons name={icon} size={24} color={theme.text} style={{ opacity: 0.8 }} />
            <View style={{ marginLeft: 15 }}>
                <Text style={[styles.menuTitle, { color: theme.text }]}>{title}</Text>
                {sub && <Text style={[styles.menuSub, { color: theme.sub }]}>{sub}</Text>}
            </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.sub} opacity={0.5} />
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 10 },
    headerTitle: { fontSize: 20, fontWeight: 'bold' },
    profileSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginTop: 10, marginBottom: 30 },
    name: { fontSize: 26, fontWeight: 'bold' },
    ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
    rating: { fontSize: 13, fontWeight: '500' },
    
    avatarContainer: { position: 'relative' },
    avatar: { width: 75, height: 75, borderRadius: 37.5, justifyContent: 'center', alignItems: 'center', elevation: 8, shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.3, shadowRadius: 5 },
    avatarText: { color: 'white', fontSize: 26, fontWeight: 'bold', letterSpacing: 1 },
    cameraBadge: { position: 'absolute', bottom: 0, right: -5, width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center', elevation: 5, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.3, shadowRadius: 3 },

    gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 20 },
    gridBtn: { width: '48%', padding: 20, borderRadius: 16, marginBottom: 15, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: '#000', shadowOffset: {width:0, height:2}, shadowOpacity: 0.05, shadowRadius: 5 },
    gridLabel: { marginTop: 10, fontSize: 14, fontWeight: '700' },
    banner: { flexDirection: 'row', marginHorizontal: 20, padding: 20, borderRadius: 16, alignItems: 'center', marginBottom: 30 },
    bannerTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
    bannerSub: { fontSize: 13, lineHeight: 18 },
    menuList: { paddingHorizontal: 20, marginTop: 10 },
    menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 30 },
    menuIconRow: { flexDirection: 'row', alignItems: 'center' },
    menuTitle: { fontSize: 16, fontWeight: '600' },
    menuSub: { fontSize: 12, marginTop: 2 },
    logoutBtn: { paddingHorizontal: 20, marginTop: 20, paddingVertical: 10 },
    logoutText: { color: '#FF3B30', fontSize: 16, fontWeight: 'bold' },
    version: { marginLeft: 20, marginTop: 20, fontSize: 12, opacity: 0.6 },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
    modalCard: { width: '85%', borderRadius: 20, padding: 25, elevation: 10 },
    modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 5 },
    modalSub: { fontSize: 14, marginBottom: 20 },
    inputLabel: { fontSize: 12, fontWeight: 'bold', marginBottom: 8, marginLeft: 2, opacity: 0.8 },
    input: { borderWidth: 1, borderRadius: 12, padding: 15, fontSize: 16, marginBottom: 20 },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 15, marginTop: 10 },
    cancelBtn: { padding: 12, borderRadius: 10 },
    cancelText: { fontWeight: '600', fontSize: 16 },
    saveBtn: { paddingHorizontal: 25, paddingVertical: 12, borderRadius: 12 },
    saveText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});