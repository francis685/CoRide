import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, 
    FlatList, SafeAreaView, KeyboardAvoidingView, Platform, StatusBar
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

const THEMES = {
    light: { bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93', border: '#E0E0E0', primary: '#5D5FEF', userBubble: '#5D5FEF', otherBubble: '#E5E5EA', otherText: '#000' },
    dark: { bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899', border: '#232333', primary: '#5D5FEF', userBubble: '#5D5FEF', otherBubble: '#2C2C2E', otherText: '#FFF' }
};

const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

export default function ChatScreen() {
    const navigation = useNavigation();
    const route = useRoute();
    const { rideId, driverName, isDarkMode = true } = route.params;
    const theme = isDarkMode ? THEMES.dark : THEMES.light;

    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [userId, setUserId] = useState(null);
    const flatListRef = useRef(null);

    useEffect(() => {
        setupChat();
    }, []);

    const setupChat = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        setUserId(user.id);

        const { data: initialMessages } = await supabase
            .from('messages')
            .select('*')
            .eq('ride_id', rideId)
            .order('created_at', { ascending: true });
        
        if (initialMessages) {
            setMessages(initialMessages);
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 200);
        }

        const channel = supabase.channel(`room_${rideId}`)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `ride_id=eq.${rideId}` }, 
            (payload) => {
                setMessages(prev => {
                    if (prev.find(m => m.id === payload.new.id || (m.text_content === payload.new.text_content && m.sender_id === payload.new.sender_id))) {
                        return prev; 
                    }
                    return [...prev, payload.new];
                });
                setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
            }).subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    };

    const sendMessage = async () => {
        const textToSend = inputText.trim();
        if (!textToSend || !userId) return;
        
        setInputText(''); 
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

        const tempMsg = {
            id: Date.now().toString(), 
            ride_id: rideId,
            sender_id: userId,
            text_content: textToSend,
            created_at: new Date().toISOString()
        };
        
        setMessages(prev => [...prev, tempMsg]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);

        const { error } = await supabase.from('messages').insert([{
            ride_id: rideId,
            sender_id: userId,
            text_content: textToSend
        }]);

        if (error) console.log("Message send error:", error);
    };

    const renderMessage = ({ item }) => {
        const isMe = item.sender_id === userId;
        return (
            <View style={[styles.messageRow, isMe ? styles.messageMe : styles.messageOther]}>
                <View style={[
                    styles.messageBubble, 
                    { backgroundColor: isMe ? theme.userBubble : theme.otherBubble },
                    isMe ? styles.bubbleMe : styles.bubbleOther
                ]}>
                    <Text style={{ color: isMe ? '#FFF' : theme.otherText, fontSize: 16, fontWeight: '500' }}>
                        {item.text_content}
                    </Text>
                    <Text style={[styles.timeText, { color: isMe ? 'rgba(255,255,255,0.7)' : theme.sub }]}>
                        {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
            
            <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border, paddingTop: STATUS_BAR_HEIGHT + 10 }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 5 }}>
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <View style={styles.headerInfo}>
                    <Text style={[styles.headerTitle, { color: theme.text }]}>{driverName || 'Chat'}</Text>
                    <Text style={[styles.headerSub, { color: theme.primary }]}>CoRide Secure Chat</Text>
                </View>
                <View style={{ width: 34 }} />
            </View>

            {/* 🟢 HARDCORE ANDROID KEYBOARD FIX */}
            <KeyboardAvoidingView 
                style={{ flex: 1 }} 
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : STATUS_BAR_HEIGHT + 20}
            >
                <FlatList
                    ref={flatListRef}
                    data={messages}
                    keyExtractor={item => item.id}
                    renderItem={renderMessage}
                    contentContainerStyle={{ padding: 15, paddingBottom: 20 }}
                    onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                />

                <View style={[styles.inputContainer, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
                    <TextInput
                        style={[styles.input, { backgroundColor: theme.bg, color: theme.text }]}
                        placeholder="Type a message..."
                        placeholderTextColor={theme.sub}
                        value={inputText}
                        onChangeText={setInputText}
                        multiline
                    />
                    <TouchableOpacity 
                        style={[styles.sendBtn, { backgroundColor: inputText.trim() ? theme.primary : theme.sub }]} 
                        onPress={sendMessage}
                        disabled={!inputText.trim()}
                    >
                        <Ionicons name="send" size={18} color="#FFF" style={{ marginLeft: 3 }} />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingBottom: 12, borderBottomWidth: 1, elevation: 3, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5 },
    headerInfo: { flex: 1, alignItems: 'center' },
    headerTitle: { fontSize: 18, fontWeight: '700' },
    headerSub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
    
    messageRow: { marginBottom: 15, flexDirection: 'row' },
    messageMe: { justifyContent: 'flex-end' },
    messageOther: { justifyContent: 'flex-start' },
    messageBubble: { maxWidth: '75%', padding: 12, borderRadius: 20 },
    bubbleMe: { borderBottomRightRadius: 5 },
    bubbleOther: { borderBottomLeftRadius: 5 },
    timeText: { fontSize: 10, alignSelf: 'flex-end', marginTop: 5 },

    inputContainer: { flexDirection: 'row', alignItems: 'center', padding: 10, paddingBottom: Platform.OS === 'ios' ? 25 : 10, borderTopWidth: 1 },
    input: { flex: 1, minHeight: 45, maxHeight: 100, borderRadius: 24, paddingHorizontal: 20, paddingTop: 12, fontSize: 16 },
    sendBtn: { width: 45, height: 45, borderRadius: 22.5, justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
});