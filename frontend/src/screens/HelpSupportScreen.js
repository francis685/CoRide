import React, { useState } from 'react';
import { 
    View, Text, ScrollView, TouchableOpacity, StyleSheet, 
    SafeAreaView, StatusBar, Linking, LayoutAnimation, UIManager, Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const THEMES = {
    light: { bg: '#F8F9FA', text: '#1A1A2E', card: '#FFFFFF', border: '#E0E0E0', sub: '#666', primary: '#5D5FEF' },
    dark: { bg: '#050511', text: '#FFFFFF', card: '#151525', border: '#232333', sub: '#AAA', primary: '#5D5FEF' }
};

const FAQS = [
    { q: "How do I cancel a ride?", a: "Go to the Activity tab, find your scheduled ride, and tap 'Cancel'. Please try to cancel well in advance to respect the community." },
    { q: "How is pricing calculated?", a: "Pricing is strictly based on fuel cost sharing. We calculate the approximate fuel used for the distance and divide it equally among the seats available." },
    { q: "How do I verify my vehicle?", a: "Add your vehicle details in the app. Our team reviews submissions within 24-48 hours. Once verified, you can start offering rides." },
    { q: "Is CoRide safe?", a: "We require authenticated logins and verified vehicle details. You can also view driver/rider ratings and contact info before the ride begins." }
];

export default function HelpSupportScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [expandedIndex, setExpandedIndex] = useState(null);

    const toggleFAQ = (index) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpandedIndex(expandedIndex === index ? null : index);
    };

    const handleEmailSupport = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        Linking.openURL('mailto:coride.connect@gmail.com?subject=CoRide App Support Request');
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            
            {/* 🟢 PREMIUM ACCENT HEADER */}
            <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: 'rgba(93, 95, 239, 0.15)' }]}>
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: theme.text }]}>Help Center</Text>
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <View style={styles.heroSection}>
                    <View style={[styles.iconBg, { backgroundColor: 'rgba(93, 95, 239, 0.1)' }]}>
                        <Ionicons name="help-buoy" size={50} color={theme.primary} />
                    </View>
                    <Text style={[styles.heroText, { color: theme.text }]}>How can we help?</Text>
                </View>

                <Text style={[styles.sectionTitle, { color: theme.sub }]}>FREQUENTLY ASKED QUESTIONS</Text>

                {FAQS.map((faq, index) => {
                    const isExpanded = expandedIndex === index;
                    return (
                        <TouchableOpacity 
                            key={index} 
                            style={[styles.faqCard, { backgroundColor: theme.card, borderColor: theme.border }]} 
                            onPress={() => toggleFAQ(index)}
                            activeOpacity={0.8}
                        >
                            <View style={styles.faqHeader}>
                                <Text style={[styles.faqQ, { color: theme.text }]}>{faq.q}</Text>
                                <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color={theme.primary} />
                            </View>
                            {isExpanded && (
                                <Text style={[styles.faqA, { color: theme.sub }]}>{faq.a}</Text>
                            )}
                        </TouchableOpacity>
                    );
                })}

                <Text style={[styles.sectionTitle, { color: theme.sub, marginTop: 20 }]}>STILL NEED HELP?</Text>

                <TouchableOpacity style={[styles.contactBtn, { backgroundColor: theme.primary }]} onPress={handleEmailSupport}>
                    <Ionicons name="mail" size={20} color="white" />
                    <Text style={styles.contactText}>Email Support Team</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, elevation: 2 },
    backBtn: { marginRight: 15, padding: 5 },
    title: { fontSize: 20, fontWeight: 'bold' },
    
    content: { padding: 20, paddingBottom: 50 },
    
    heroSection: { alignItems: 'center', marginBottom: 30, marginTop: 10 },
    iconBg: { width: 90, height: 90, borderRadius: 45, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
    heroText: { fontSize: 24, fontWeight: 'bold' },
    
    sectionTitle: { fontSize: 12, fontWeight: 'bold', marginBottom: 15, letterSpacing: 1 },
    
    faqCard: { width: '100%', padding: 18, borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
    faqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    faqQ: { fontSize: 16, fontWeight: '600', flex: 1, paddingRight: 10 },
    faqA: { fontSize: 14, lineHeight: 22, marginTop: 15, opacity: 0.9 },
    
    contactBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, borderRadius: 16, marginTop: 5, gap: 10, shadowColor: '#5D5FEF', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
    contactText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});