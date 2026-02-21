import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, Dimensions, 
    SafeAreaView, StatusBar, KeyboardAvoidingView, Platform, 
    ScrollView, Alert, ActivityIndicator, Animated, Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native'; 
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker'; 
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;
const TOP_PADDING = Platform.OS === 'android' ? STATUS_BAR_HEIGHT + 20 : 0;

// 🟢 DYNAMIC THEMES
const THEMES = {
    light: {
        bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93',
        input: '#F1F3F5', primary: '#5D5FEF', border: '#E0E0E0',
        glow: '#5D5FEF', placeholder: '#A0A0B0',
        activeTypeBg: '#5D5FEF', activeTypeText: '#FFFFFF',
        inactiveTypeBg: '#FFFFFF', inactiveTypeBorder: '#E0E0E0'
    },
    dark: {
        bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899',
        input: '#1F1F2E', primary: '#5D5FEF', border: '#232333',
        glow: '#5D5FEF', placeholder: '#555566',
        activeTypeBg: '#5D5FEF', activeTypeText: '#FFFFFF',
        inactiveTypeBg: '#1F1F2E', inactiveTypeBorder: '#232333'
    }
};

export default function AddVehicleScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    
    // 🟢 1. GET THEME FROM HOME SCREEN
    const { isDarkMode } = route.params || { isDarkMode: true }; 
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [loading, setLoading] = useState(false);
    
    // Data State
    const [category, setCategory] = useState('Economy'); 
    const [type, setType] = useState('Car'); 
    const [model, setModel] = useState('');
    const [plate, setPlate] = useState('');
    const [seats, setSeats] = useState('3');
    const [licenseImage, setLicenseImage] = useState(null);
    const [rcImage, setRcImage] = useState(null);

    const pulseAnim = useRef(new Animated.Value(1)).current;

    // 🟢 COMMENTED OUT TO REMOVE BREATHING EFFECT
    /*
    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.2, duration: 3000, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 3000, useNativeDriver: true })
            ])
        ).start();
    }, []);
    */

    const pickImage = async (setter) => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true, aspect: [4, 3], quality: 0.5, base64: true,
        });

        if (!result.canceled) {
            setter(result.assets[0]);
            Haptics.selectionAsync();
        }
    };

    const uploadImage = async (imageAsset, fileName) => {
        const ext = imageAsset.uri.substring(imageAsset.uri.lastIndexOf('.') + 1);
        const filePath = `${fileName}.${ext}`;
        
        // Convert to ArrayBuffer for reliable upload
        const arrayBuffer = await fetch(imageAsset.uri).then(res => res.arrayBuffer());

        const { data, error } = await supabase.storage
            .from('vehicle-docs')
            .upload(filePath, arrayBuffer, {
                contentType: imageAsset.mimeType,
                upsert: true
            });

        if (error) throw error;
        return supabase.storage.from('vehicle-docs').getPublicUrl(filePath).data.publicUrl;
    };

    const handleAddVehicle = async () => {
        if (!model || !plate || !licenseImage || !rcImage) { 
            Alert.alert("Missing Details", "Please fill in all fields and upload documents."); 
            return; 
        }
        
        setLoading(true);
        try {
            // 🟢 FIXED: Better user validation
            const { data: { user }, error: userError } = await supabase.auth.getUser();
            
            if (userError || !user) {
                console.error('❌ User error:', userError);
                Alert.alert("Error", "You must be logged in to add a vehicle");
                setLoading(false);
                return;
            }

            console.log('✅ Current user ID:', user.id);

            // 🟢 Upload images
            console.log('📤 Uploading images...');
            const licenseUrl = await uploadImage(licenseImage, `${user.id}_license_${Date.now()}`);
            const rcUrl = await uploadImage(rcImage, `${user.id}_rc_${Date.now()}`);
            console.log('✅ Images uploaded');

            // 🟢 FIXED: Better data preparation and error handling
            const vehicleData = {
                user_id: user.id,
                type: type,
                model: model.trim(),
                plate_number: plate.toUpperCase().trim(),
                seats: parseInt(seats),
                mileage_category: category,
                verification_status: 'Pending',
                license_image_url: licenseUrl,
                rc_book_image_url: rcUrl,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };

            console.log('💾 Inserting vehicle:', vehicleData);

            const { data: insertedData, error: insertError } = await supabase
                .from('vehicles')
                .insert([vehicleData])
                .select()
                .single();

            // 🟢 FIXED: Better error handling
            if (insertError) {
                console.error('❌ Insert error:', insertError);
                console.error('Error details:', JSON.stringify(insertError, null, 2));
                
                if (insertError.code === '42501') {
                    Alert.alert(
                        "Permission Denied", 
                        "Database security blocked this. Please contact support.\n\nError: " + insertError.message
                    );
                } else if (insertError.code === '23505') {
                    Alert.alert("Duplicate Entry", "This vehicle is already registered.");
                } else {
                    Alert.alert("Database Error", insertError.message);
                }
                
                setLoading(false);
                return;
            }

            console.log('✅ Vehicle added successfully:', insertedData);

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert("Submitted! ✅", "Your vehicle is under verification.", [
                { text: "OK", onPress: () => navigation.goBack() } 
            ]);

        } catch (error) {
            console.error('❌ Unexpected error:', error);
            Alert.alert("Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg, paddingTop: TOP_PADDING }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} translucent={true} backgroundColor="transparent" />
            
            {/* Background Glow (Only in Dark Mode) */}
            {/* 🟢 COMMENTED OUT TO REMOVE BREATHING EFFECT */}
            {/*
            {isDarkMode && (
                <Animated.View pointerEvents="none" style={[styles.glowEffect, { transform: [{ scale: pulseAnim }] }]} />
            )}
            */}

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: theme.card }]}>
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Register Vehicle</Text>
            </View>

            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                    
                    {/* 1. Type Selector */}
                    <Text style={[styles.sectionHeader, { color: theme.sub }]}>VEHICLE TYPE</Text>
                    <View style={styles.typeContainer}>
                        <TouchableOpacity 
                            style={[
                                styles.typeBtn, 
                                { borderColor: theme.border },
                                type === 'Bike' ? { backgroundColor: theme.activeTypeBg, borderColor: theme.activeTypeBg } : { backgroundColor: theme.inactiveTypeBg }
                            ]} 
                            onPress={() => { setType('Bike'); setCategory('Bike'); setSeats('1'); Haptics.selectionAsync(); }}
                        >
                            <Ionicons name="bicycle" size={24} color={type === 'Bike' ? 'white' : theme.sub} />
                            <Text style={[styles.typeText, { color: type === 'Bike' ? 'white' : theme.sub }]}>Bike</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[
                                styles.typeBtn, 
                                { borderColor: theme.border },
                                type === 'Car' ? { backgroundColor: theme.activeTypeBg, borderColor: theme.activeTypeBg } : { backgroundColor: theme.inactiveTypeBg }
                            ]} 
                            onPress={() => { setType('Car'); setCategory('Economy'); setSeats('3'); Haptics.selectionAsync(); }}
                        >
                            <Ionicons name="car-sport" size={24} color={type === 'Car' ? 'white' : theme.sub} />
                            <Text style={[styles.typeText, { color: type === 'Car' ? 'white' : theme.sub }]}>Car</Text>
                        </TouchableOpacity>
                    </View>

                    {/* 2. Mileage Category */}
                    {type === 'Car' && (
                        <>
                            <Text style={[styles.sectionHeader, { color: theme.sub, marginTop: 10 }]}>CATEGORY (For Pricing)</Text>
                            <View style={styles.catContainer}>
                                {['Economy', 'Sedan', 'SUV'].map((cat) => (
                                    <TouchableOpacity 
                                        key={cat}
                                        style={[
                                            styles.catBtn, 
                                            { backgroundColor: theme.input, borderColor: theme.border },
                                            category === cat && { borderColor: theme.primary, backgroundColor: isDarkMode ? 'rgba(93, 95, 239, 0.2)' : '#E8E8FF' }
                                        ]}
                                        onPress={() => { setCategory(cat); Haptics.selectionAsync(); }}
                                    >
                                        <Text style={[styles.catText, { color: theme.sub }, category === cat && { color: theme.primary }]}>{cat}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </>
                    )}

                    {/* 3. Details Card */}
                    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
                        
                        <View style={styles.inputWrapper}>
                            <Text style={[styles.label, { color: theme.sub }]}>VEHICLE MODEL</Text>
                            <TextInput 
                                style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]} 
                                placeholder={type === 'Bike' ? "e.g. Royal Enfield" : "e.g. Swift Dzire"} 
                                placeholderTextColor={theme.placeholder} 
                                value={model} 
                                onChangeText={setModel} 
                            />
                        </View>

                        <View style={styles.inputWrapper}>
                            <Text style={[styles.label, { color: theme.sub }]}>NUMBER PLATE</Text>
                            <TextInput 
                                style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]} 
                                placeholder="e.g. KA 19 MG 1234" 
                                placeholderTextColor={theme.placeholder} 
                                value={plate} 
                                onChangeText={setPlate} 
                                autoCapitalize="characters"
                            />
                        </View>

                        {/* 4. Document Upload */}
                        <Text style={[styles.label, { color: theme.sub, marginTop: 10 }]}>VERIFICATION DOCUMENTS</Text>
                        <View style={styles.docRow}>
                            <TouchableOpacity style={[styles.docBtn, { backgroundColor: theme.input, borderColor: theme.primary }]} onPress={() => pickImage(setLicenseImage)}>
                                {licenseImage ? (
                                    <Image source={{ uri: licenseImage.uri }} style={styles.docPreview} />
                                ) : (
                                    <>
                                        <Ionicons name="card-outline" size={24} color={theme.primary} />
                                        <Text style={[styles.docText, { color: theme.primary }]}>License</Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity style={[styles.docBtn, { backgroundColor: theme.input, borderColor: theme.primary }]} onPress={() => pickImage(setRcImage)}>
                                {rcImage ? (
                                    <Image source={{ uri: rcImage.uri }} style={styles.docPreview} />
                                ) : (
                                    <>
                                        <Ionicons name="document-text-outline" size={24} color={theme.primary} />
                                        <Text style={[styles.docText, { color: theme.primary }]}>RC Book</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity 
                            style={[styles.mainButton, { backgroundColor: theme.primary }]} 
                            onPress={handleAddVehicle} 
                            disabled={loading}
                        >
                            {loading ? <ActivityIndicator color="white" /> : <Text style={styles.mainButtonText}>Submit for Verification</Text>}
                        </TouchableOpacity>

                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { padding: 25 },
    
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, paddingHorizontal: 10 },
    backBtn: { marginRight: 15, padding: 10, borderRadius: 12 },
    headerTitle: { fontSize: 24, fontWeight: 'bold' },

    glowEffect: { 
        position: 'absolute', top: -150, right: -100, 
        width: 400, height: 400, borderRadius: 200, 
        backgroundColor: '#5D5FEF', opacity: 0.15, zIndex: -1 
    },

    sectionHeader: { fontSize: 12, fontWeight: 'bold', marginBottom: 10, letterSpacing: 1 },

    typeContainer: { flexDirection: 'row', gap: 15, marginBottom: 20 },
    typeBtn: { 
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', 
        padding: 15, borderRadius: 16, borderWidth: 1, gap: 10 
    },
    typeText: { fontWeight: 'bold' },

    catContainer: { flexDirection: 'row', gap: 10, marginBottom: 25 },
    catBtn: { 
        flex: 1, alignItems: 'center', padding: 12, 
        borderRadius: 12, borderWidth: 1
    },
    catText: { fontSize: 12, fontWeight: '600' },

    card: { borderRadius: 24, padding: 25, borderWidth: 1, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    
    inputWrapper: { marginBottom: 20 },
    label: { fontSize: 11, fontWeight: 'bold', marginBottom: 8, letterSpacing: 0.5 },
    input: { borderRadius: 12, padding: 15, fontSize: 16, borderWidth: 1, height: 55 },
    
    docRow: { flexDirection: 'row', gap: 15, marginBottom: 25 },
    docBtn: { 
        flex: 1, height: 100, borderRadius: 16, 
        borderStyle: 'dashed', borderWidth: 1.5,
        justifyContent: 'center', alignItems: 'center', gap: 5
    },
    docText: { fontSize: 12, fontWeight: '600' },
    docPreview: { width: '100%', height: '100%', borderRadius: 14 },

    mainButton: { 
        borderRadius: 14, height: 55, justifyContent: 'center', alignItems: 'center', marginTop: 10,
        shadowColor: "#5D5FEF", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 
    },
    mainButtonText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});