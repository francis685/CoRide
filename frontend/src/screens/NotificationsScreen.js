import React, { useState, useEffect } from 'react';
import { 
    View, Text, StyleSheet, TouchableOpacity, FlatList, 
    SafeAreaView, StatusBar, ActivityIndicator, Platform,
    ScrollView, Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93', border: '#E0E0E0', primary: '#5D5FEF', danger: '#FF3B30', unreadBg: '#F0F0FF' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', border: '#232333', primary: '#5D5FEF', danger: '#FF453A', unreadBg: '#151530' }
};

export default function NotificationsScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDarkMode = true } = route.params || {};
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchNotifications();
    }, []);

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data, error } = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            if (error) throw error;
            setNotifications(data || []);

            // Mark all as read instantly upon opening
            const unreadIds = (data || []).filter(n => !n.is_read).map(n => n.id);
            if (unreadIds.length > 0) {
                await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds);
            }
        } catch (error) {
            console.error("Error fetching notifications:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setNotifications(prev => prev.filter(n => n.id !== id));
        await supabase.from('notifications').delete().eq('id', id);
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const renderNotification = ({ item }) => {
        return (
            <View style={{ marginBottom: 15 }}>
                {/* 🟢 IOS-STYLE SWIPE TO DELETE */}
                <ScrollView 
                    horizontal 
                    showsHorizontalScrollIndicator={false} 
                    pagingEnabled={true}
                    snapToInterval={width}
                    decelerationRate="fast"
                    contentContainerStyle={{ alignItems: 'center' }}
                >
                    <View style={[styles.card, { backgroundColor: item.is_read ? theme.card : theme.unreadBg, borderColor: theme.border, width: width - 40, marginHorizontal: 20 }]}>
                        <View style={[styles.iconBox, { backgroundColor: theme.primary + '20' }]}>
                            <Ionicons name="notifications" size={24} color={theme.primary} />
                        </View>
                        <View style={styles.textContainer}>
                            <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
                            <Text style={[styles.message, { color: theme.sub }]}>{item.message}</Text>
                            <Text style={[styles.time, { color: theme.sub }]}>{formatDate(item.created_at)}</Text>
                        </View>
                        {!item.is_read && <View style={[styles.unreadDot, { backgroundColor: theme.primary }]} />}
                    </View>

                    {/* RED TRASH CAN */}
                    <View style={{ width: 80, height: '100%', paddingRight: 20 }}>
                        <TouchableOpacity 
                            style={[styles.deleteBtn, { backgroundColor: theme.danger }]} 
                            onPress={() => handleDelete(item.id)}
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
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
            
            <View style={[styles.header, { borderBottomColor: theme.border, paddingTop: STATUS_BAR_HEIGHT + 15 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 5, marginLeft: -5 }}>
                    <Ionicons name="arrow-back" size={28} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Notifications</Text>
                <View style={{ width: 28 }} />
            </View>

            {loading ? (
                <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /></View>
            ) : (
                <FlatList
                    data={notifications}
                    keyExtractor={item => item.id}
                    renderItem={renderNotification}
                    contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Ionicons name="notifications-off-outline" size={60} color={theme.border} />
                            <Text style={{ color: theme.sub, marginTop: 15, fontSize: 16 }}>You have no new alerts.</Text>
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
    headerTitle: { fontSize: 22, fontWeight: '800' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    card: { flexDirection: 'row', padding: 20, borderRadius: 20, borderWidth: 1, elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
    iconBox: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
    textContainer: { flex: 1, justifyContent: 'center' },
    title: { fontSize: 16, fontWeight: '700', marginBottom: 5 },
    message: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
    time: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', opacity: 0.6 },
    unreadDot: { position: 'absolute', top: 20, right: 20, width: 10, height: 10, borderRadius: 5 },
    deleteBtn: { flex: 1, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    emptyState: { alignItems: 'center', marginTop: 100 }
});