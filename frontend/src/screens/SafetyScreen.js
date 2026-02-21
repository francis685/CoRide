import React from 'react';
import { 
    View, Text, StyleSheet, TouchableOpacity, SafeAreaView, 
    ScrollView, Alert, Linking, StatusBar, Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

// 🟢 ANDROID HEADER FIX: Calculates the exact height of the Android notch/status bar
const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93', border: '#E0E0E0', primary: '#5D5FEF', danger: '#FF3B30', warning: '#FFCC00' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', border: '#232333', primary: '#5D5FEF', danger: '#FF453A', warning: '#FFD60A' }
};

export default function SafetyScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const isDarkMode = route.params?.isDarkMode ?? true;
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const callPolice = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        Alert.alert("Emergency SOS", "Are you sure you want to dial 112?", [
            { text: "Cancel", style: "cancel" },
            { text: "Call 112", style: "destructive", onPress: () => Linking.openURL('tel:112') }
        ]);
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            {/* Setting Android StatusBar to translucent so the padding calculation works perfectly */}
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
            
            {/* 🟢 FIXED: Android Safe Padding & Purple Back Arrow! */}
            <View style={[styles.header, { borderBottomColor: theme.border, paddingTop: Platform.OS === 'ios' ? 10 : STATUS_BAR_HEIGHT + 15 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: theme.text }]}>Safety & Security</Text>
                <View style={{width: 28}} />
            </View>

            <ScrollView contentContainerStyle={{ padding: 20 }}>
                
                {/* 🔴 EMERGENCY SOS COMPONENT */}
                <View style={[styles.sosCard, { backgroundColor: theme.card, borderColor: theme.danger }]}>
                    <View style={styles.sosHeader}>
                        <Ionicons name="warning" size={32} color={theme.danger} />
                        <Text style={[styles.sosTitle, { color: theme.danger }]}>Emergency SOS</Text>
                    </View>
                    <Text style={[styles.sosDesc, { color: theme.text }]}>
                        If you are in immediate danger, police will be notified of your exact location.
                    </Text>
                    <TouchableOpacity style={[styles.callBtn, { backgroundColor: theme.danger }]} onPress={callPolice}>
                        <Text style={styles.callBtnText}>Call Police (112)</Text>
                    </TouchableOpacity>
                </View>

                {/* SAFETY FEATURES */}
                <Text style={[styles.sectionTitle, { color: theme.sub }]}>DURING YOUR RIDE</Text>

                <TouchableOpacity style={[styles.actionRow, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
                    <View style={[styles.iconBox, { backgroundColor: 'rgba(93, 95, 239, 0.1)' }]}>
                        <Ionicons name="share-social" size={22} color={theme.primary} />
                    </View>
                    <View style={styles.actionTextContainer}>
                        <Text style={[styles.actionTitle, { color: theme.text }]}>Share Live Location</Text>
                        <Text style={[styles.actionSub, { color: theme.sub }]}>Send your real-time route to family.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={theme.sub} />
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionRow, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
                    <View style={[styles.iconBox, { backgroundColor: 'rgba(255, 204, 0, 0.1)' }]}>
                        <Ionicons name="recording" size={22} color={theme.warning} />
                    </View>
                    <View style={styles.actionTextContainer}>
                        <Text style={[styles.actionTitle, { color: theme.text }]}>Audio Recording</Text>
                        <Text style={[styles.actionSub, { color: theme.sub }]}>Record encrypted audio if you feel unsafe.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={theme.sub} />
                </TouchableOpacity>

                <Text style={[styles.sectionTitle, { color: theme.sub, marginTop: 25 }]}>SUPPORT</Text>

                <TouchableOpacity style={[styles.actionRow, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
                    <View style={[styles.iconBox, { backgroundColor: 'rgba(142, 142, 147, 0.1)' }]}>
                        <Ionicons name="people" size={22} color={theme.text} />
                    </View>
                    <View style={styles.actionTextContainer}>
                        <Text style={[styles.actionTitle, { color: theme.text }]}>Manage Trusted Contacts</Text>
                        <Text style={[styles.actionSub, { color: theme.sub }]}>Add 3 contacts for emergencies.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={theme.sub} />
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionRow, { backgroundColor: theme.card, borderBottomColor: 'transparent' }]}>
                    <View style={[styles.iconBox, { backgroundColor: 'rgba(142, 142, 147, 0.1)' }]}>
                        <Ionicons name="document-text" size={22} color={theme.text} />
                    </View>
                    <View style={styles.actionTextContainer}>
                        <Text style={[styles.actionTitle, { color: theme.text }]}>Community Guidelines</Text>
                        <Text style={[styles.actionSub, { color: theme.sub }]}>Read our zero-tolerance policies.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={theme.sub} />
                </TouchableOpacity>

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    // 🟢 FIXED: Removed paddingVertical so our dynamic top padding isn't messed up
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 15, borderBottomWidth: 1 },
    backBtn: { padding: 5, marginLeft: -5 },
    title: { fontSize: 20, fontWeight: '800' },
    
    sosCard: { borderRadius: 20, padding: 25, borderWidth: 2, marginBottom: 30, shadowColor: '#FF3B30', shadowOpacity: 0.15, shadowRadius: 20, elevation: 10 },
    sosHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    sosTitle: { fontSize: 24, fontWeight: '900', marginLeft: 10 },
    sosDesc: { fontSize: 14, fontWeight: '500', lineHeight: 20, marginBottom: 25 },
    callBtn: { paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
    callBtnText: { color: 'white', fontSize: 18, fontWeight: '800' },

    sectionTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 10, marginLeft: 10 },
    actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18, paddingHorizontal: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 12, marginBottom: 8 },
    iconBox: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
    actionTextContainer: { flex: 1 },
    actionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
    actionSub: { fontSize: 12 }
});