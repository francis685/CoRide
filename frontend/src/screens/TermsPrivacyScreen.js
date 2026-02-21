import React, { useState } from 'react';
import { 
    View, Text, ScrollView, TouchableOpacity, StyleSheet, 
    SafeAreaView, StatusBar, LayoutAnimation, UIManager, Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const THEMES = {
    light: { bg: '#F8F9FA', text: '#1A1A2E', card: '#FFFFFF', border: '#E0E0E0', sub: '#666', primary: '#5D5FEF', highlight: '#F0F0FF' },
    dark: { bg: '#050511', text: '#FFFFFF', card: '#151525', border: '#232333', sub: '#AAA', primary: '#5D5FEF', highlight: '#1A1A2E' }
};

export default function TermsPrivacyScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [activeTab, setActiveTab] = useState('privacy');

    const switchTab = (tab) => {
        if (activeTab === tab) return;
        Haptics.selectionAsync(); 
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setActiveTab(tab);
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            
            {/* 🟢 PREMIUM ACCENT HEADER */}
            <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: 'rgba(93, 95, 239, 0.15)' }]}>
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: theme.text }]}>Legal Center</Text>
            </View>

            <View style={styles.tabContainer}>
                <View style={[styles.tabSegment, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <TouchableOpacity style={[styles.tab, activeTab === 'privacy' && { backgroundColor: theme.primary }]} onPress={() => switchTab('privacy')}>
                        <Text style={[styles.tabText, { color: activeTab === 'privacy' ? '#FFF' : theme.sub }]}>Privacy Policy</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.tab, activeTab === 'terms' && { backgroundColor: theme.primary }]} onPress={() => switchTab('terms')}>
                        <Text style={[styles.tabText, { color: activeTab === 'terms' ? '#FFF' : theme.sub }]}>Terms of Service</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <Text style={[styles.lastUpdated, { color: theme.sub }]}>Last Updated: Feb 15, 2026</Text>

                {activeTab === 'privacy' ? (
                    <View>
                        <Section title="1. Introduction" theme={theme}>
                            Welcome to CoRide. Your privacy is critically important to us. This policy explains how we handle, store, and protect your personal data.
                        </Section>
                        <Section title="2. Data We Collect" theme={theme}>
                            We collect the following to provide secure ride-sharing services:{'\n\n'}
                            • Identity: Name, Phone Number, Email.{'\n'}
                            • Location: Precise GPS data for navigation & matching.{'\n'}
                            • Media: Profile photos and vehicle documents.
                        </Section>
                        <Section title="3. Third Party Services" theme={theme}>
                            We use trusted partners to power our app securely:{'\n\n'}
                            • Google Maps: For navigation and routing.{'\n'}
                            • Supabase: For secure, encrypted data storage.{'\n'}
                            • Razorpay: For processing payments securely.
                        </Section>
                    </View>
                ) : (
                    <View>
                        <Section title="1. Acceptance" theme={theme}>
                            By using CoRide, you agree to these terms. We are a platform connecting riders and drivers to share journey costs fairly.
                        </Section>
                        <Section title="2. User Safety & Conduct" theme={theme}>
                            You agree to use the service responsibly. Any harassment, dangerous driving, or misuse of the platform will result in an immediate and permanent ban. Drivers must hold a valid license and insurance.
                        </Section>
                        <Section title="3. Payments & Refunds" theme={theme}>
                            Payments are processed securely via Razorpay. Refunds are subject to our standard cancellation policy. CoRide facilitates cost-sharing, not commercial taxi fares.
                        </Section>
                    </View>
                )}

                <View style={[styles.contactBox, { backgroundColor: theme.highlight }]}>
                    <Ionicons name="mail" size={24} color={theme.primary} style={{marginBottom: 10}} />
                    <Text style={{ color: theme.text, fontWeight: 'bold', fontSize: 16 }}>Questions or Concerns?</Text>
                    <Text style={{ color: theme.sub, marginTop: 5 }}>coride.connect@gmail.com</Text>
                </View>

                <Text style={[styles.footer, { color: theme.sub }]}>© 2026 CoRide India. All rights reserved.</Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const Section = ({ title, children, theme }) => (
    <View style={styles.section}>
        <Text style={[styles.heading, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.paragraph, { color: theme.sub }]}>{children}</Text>
    </View>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, elevation: 2 },
    backBtn: { marginRight: 15, padding: 5 },
    title: { fontSize: 20, fontWeight: 'bold' },
    
    tabContainer: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
    tabSegment: { flexDirection: 'row', borderRadius: 25, borderWidth: 1, padding: 4 },
    tab: { flex: 1, paddingVertical: 10, borderRadius: 20, alignItems: 'center' },
    tabText: { fontWeight: '700', fontSize: 14 },

    content: { padding: 25, paddingBottom: 50 },
    lastUpdated: { fontSize: 12, fontWeight: 'bold', marginBottom: 20, textTransform: 'uppercase', letterSpacing: 1 },
    section: { marginBottom: 25 },
    heading: { fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
    paragraph: { fontSize: 15, lineHeight: 24 },
    
    contactBox: { padding: 20, borderRadius: 16, alignItems: 'center', marginTop: 10, marginBottom: 30 },
    footer: { textAlign: 'center', fontSize: 12, opacity: 0.7 }
});