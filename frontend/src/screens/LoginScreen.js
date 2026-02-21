import React, { useState, useEffect, useRef } from 'react';
import { 
    View, Text, TextInput, TouchableOpacity, StyleSheet, Dimensions, 
    Animated, StatusBar, KeyboardAvoidingView, Platform, 
    ScrollView, Alert, LayoutAnimation, UIManager, Image, ActivityIndicator, Easing, Keyboard, Linking
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native'; 
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase'; 

// 🟢 CRITICAL FIX: MATCHING APP.JSON SCHEME
const APP_DEEP_LINK = 'io.supabase.coride://login-callback'; 

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');
const TOP_PADDING = Platform.OS === 'ios' ? 60 : (StatusBar.currentHeight || 24) + 50;

const THEMES = {
    light: {
        bg: '#F8F9FA', card: '#FFFFFF', text: '#1A1A2E', sub: '#8E8E93',
        input: '#F1F3F5', primary: '#5D5FEF', border: '#E0E0E0',
        toggleIcon: '#FFA500', toggleBg: '#FFFFFF', socialBtn: '#FFFFFF',
        socialBorder: '#E0E0E0', placeholder: '#A0A0B0', shadow: '#000'
    },
    dark: {
        bg: '#050511', card: '#151525', text: '#FFFFFF', sub: '#888899',
        input: '#1F1F2E', primary: '#5D5FEF', border: '#232333',
        toggleIcon: '#FFD700', toggleBg: '#1F1F2E', socialBtn: '#1F1F2E',
        socialBorder: '#2C2C35', placeholder: '#666', shadow: '#5D5FEF'
    }
};

export default function LoginScreen() {
    const navigation = useNavigation(); 
    const [isLogin, setIsLogin] = useState(true); 
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState(''); 
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState(''); 
    const [loading, setLoading] = useState(false);
    const [isDark, setIsDark] = useState(true); 
    const [keyboardVisible, setKeyboardVisible] = useState(false);

    const theme = isDark ? THEMES.dark : THEMES.light;

    useEffect(() => {
        const showSubscription = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
        const hideSubscription = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
        return () => { showSubscription.remove(); hideSubscription.remove(); };
    }, []);

    // 🟢 MODULE 1: STRICT SESSION CHECK
    useEffect(() => {
        const checkSession = async () => {
            try {
                const { data: { user }, error } = await supabase.auth.getUser();
                if (error || !user) {
                    return; 
                }
                console.log("Valid user found, navigating home...");
                navigation.replace('Home', { isDarkModePref: isDark });
            } catch (err) {
                console.log("Session verification failed:", err);
                await supabase.auth.signOut();
            }
        };

        checkSession();

        const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN' && session) {
                navigation.replace('Home', { isDarkModePref: isDark });
            }
        });

        return () => { authListener.subscription.unsubscribe(); };
    }, []);

    // Animation Logic
    const fadeAnim = useRef(new Animated.Value(0)).current;    
    const slideAnim = useRef(new Animated.Value(30)).current; 
    const bikePos = useRef(new Animated.Value(-200)).current; 
    const carPos = useRef(new Animated.Value(200)).current;    
    const flashScale = useRef(new Animated.Value(0)).current; 
    const textOpacity = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current; 

    useEffect(() => {
        Animated.sequence([
            Animated.parallel([
                Animated.spring(bikePos, { toValue: -35, friction: 7, tension: 40, useNativeDriver: true }),
                Animated.spring(carPos, { toValue: 35, friction: 7, tension: 40, useNativeDriver: true }),
            ]),
            Animated.spring(flashScale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: true }),
            Animated.timing(textOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.parallel([
                Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
                Animated.spring(slideAnim, { toValue: 0, friction: 8, useNativeDriver: true })
            ])
        ]).start();

        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.2, duration: 3000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 3000, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
            ])
        ).start();
    }, []);

    const toggleMode = (mode) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsLogin(mode === 'login');
        Haptics.selectionAsync();
    };

    const toggleTheme = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setIsDark(!isDark);
    };

    // 🟢 MODULE 2: FORGOT PASSWORD LOGIC
    const handleForgotPassword = async () => {
        if (!email) {
            Alert.alert("Enter Email", "Please enter your email address in the field above first.");
            return;
        }
        setLoading(true);
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email);
            if (error) throw error;
            Alert.alert("Check your Email", "We have sent a password reset link to " + email);
        } catch (error) {
            Alert.alert("Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    // 🟢 MODULE 3: SOCIAL LOGIN
    const handleSocialLogin = async (provider) => {
        setLoading(true);
        try {
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: provider.toLowerCase(),
                options: {
                    redirectTo: APP_DEEP_LINK, 
                    skipBrowserRedirect: true, 
                },
            });

            if (error) throw error;
            
            if (data?.url) {
                const res = await Linking.openURL(data.url);
            }

        } catch (error) {
            Alert.alert("Login Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    // 🟢 MODULE 5: HANDLE LOGIN / SIGN UP
    const handleSubmit = async () => {
        if (!email || !password) { Alert.alert("Missing Fields", "Please fill in all fields."); return; }
        setLoading(true);
        try {
            if (isLogin) {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else {
                if (!fullName || !phone) { Alert.alert("Missing Name/Phone", "Please enter your details."); return; }
                if (password !== confirmPassword) { Alert.alert("Error", "Passwords do not match!"); return; }

                const { data: { session, user }, error } = await supabase.auth.signUp({ 
                    email, 
                    password,
                    options: {
                        data: {
                            full_name: fullName,
                            phone_number: '+91' + phone
                        }
                    }
                });

                if (error) throw error;

                if (session) {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                } else {
                    Alert.alert('Verify Account', 'Success! Please check your email to verify.');
                }
            }
        } catch (error) {
            Alert.alert("Authentication Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.bg }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent={true} backgroundColor="transparent" />

            <Animated.View pointerEvents="none" style={[styles.glowEffect, { transform: [{ scale: pulseAnim }], opacity: isDark ? 0.25 : 0.15 }]} />

            <View style={[styles.topRightContainer, { top: TOP_PADDING - 20 }]} pointerEvents="box-none">
                <TouchableOpacity onPress={toggleTheme} style={[styles.themeBtn, { backgroundColor: theme.toggleBg, borderColor: theme.border }]}>
                    <Ionicons name="moon" size={22} color={theme.toggleIcon} />
                </TouchableOpacity>
            </View>

            <KeyboardAvoidingView 
                behavior={Platform.OS === "ios" ? "height" : "height"} 
                style={[styles.keyboardContainer, { paddingTop: TOP_PADDING }]}
            >
                <View style={styles.mainContent}>
                    
                    <View style={styles.logoContainer}>
                        <View style={styles.iconCluster}>
                            <Animated.View style={{ transform: [{ translateX: bikePos }, { scaleX: -1 }] }}>
                                <Ionicons name="bicycle" size={50} color={theme.primary} style={{ opacity: isDark ? 0.8 : 0.6 }} />
                            </Animated.View>
                            <Animated.View style={{ position: 'absolute', transform: [{ translateX: carPos }] }}>
                                <Ionicons name="car-sport" size={68} color={theme.text} />
                            </Animated.View>
                            <Animated.View style={{ position: 'absolute', top: -15, transform: [{ scale: flashScale }] }}>
                                <Ionicons name="flash" size={28} color="#FFD700" />
                            </Animated.View>
                        </View>
                        <Animated.View style={[styles.textStack, { opacity: textOpacity }]}>
                            <Text style={[styles.logoText, { color: theme.text }]}>CoRide<Text style={{ color: theme.primary }}>.</Text></Text>
                            <Text style={[styles.subLogoText, { color: theme.sub }]}>PAN-INDIA RIDESHARE ENGINE</Text>
                        </Animated.View>
                    </View>
                    
                    <Animated.View style={[styles.card, { 
                        backgroundColor: theme.card, 
                        opacity: fadeAnim, 
                        transform: [{ translateY: slideAnim }], 
                        borderWidth: 1.5, 
                        borderColor: isDark ? 'rgba(255, 255, 255, 0.2)' : theme.border, 
                        shadowColor: isDark ? '#FFFFFF' : '#000', 
                        shadowOffset: { width: 0, height: 0 }, 
                        shadowOpacity: isDark ? 0.15 : 0.1, 
                        shadowRadius: 20, 
                        elevation: 5 
                    }]}>
                        
                        <View style={styles.tabContainer}>
                            <TouchableOpacity style={styles.tabItem} onPress={() => toggleMode('login')}>
                                <Text style={[isLogin ? styles.activeTabText : styles.inactiveTabText, { color: isLogin ? theme.primary : theme.sub }]}>LOGIN</Text>
                                {isLogin && <View style={[styles.activeLine, { backgroundColor: theme.primary }]} />}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.tabItem} onPress={() => toggleMode('signup')}>
                                <Text style={[!isLogin ? styles.activeTabText : styles.inactiveTabText, { color: !isLogin ? theme.primary : theme.sub }]}>SIGN UP</Text>
                                {!isLogin && <View style={[styles.activeLine, { backgroundColor: theme.primary }]} />}
                            </TouchableOpacity>
                        </View>

                        <ScrollView 
                            showsVerticalScrollIndicator={false} 
                            contentContainerStyle={{ paddingBottom: 10 }}
                            bounces={false}
                        >
                            {!isLogin && (
                                <>
                                    <View style={{ marginBottom: 15 }}>
                                        <Text style={[styles.label, { color: theme.sub }]}>FULL NAME</Text>
                                        <TextInput style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]} placeholder="John Doe" placeholderTextColor={theme.placeholder} value={fullName} onChangeText={setFullName} />
                                    </View>
                                    <View style={{ marginBottom: 15 }}>
                                        <Text style={[styles.label, { color: theme.sub }]}>PHONE NUMBER</Text>
                                        <View style={[styles.input, { backgroundColor: theme.input, borderColor: theme.border, flexDirection: 'row', alignItems: 'center', paddingVertical: 0 }]}>
                                            <Text style={{fontSize: 20}}>🇮🇳</Text>
                                            <Text style={{ color: theme.text, fontWeight: 'bold', marginLeft: 5 }}>+91</Text>
                                            <View style={{ width: 1, height: 20, backgroundColor: theme.sub, marginHorizontal: 10, opacity: 0.5 }} />
                                            <TextInput style={{ flex: 1, color: theme.text, fontSize: 16 }} placeholder="98765 43210" placeholderTextColor={theme.placeholder} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={10} />
                                        </View>
                                    </View>
                                </>
                            )}

                            <View style={{ marginBottom: 15 }}>
                                <Text style={[styles.label, { color: theme.sub }]}>EMAIL ADDRESS</Text>
                                <TextInput style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]} placeholder="name@company.com" placeholderTextColor={theme.placeholder} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                            </View>

                            <View style={{ marginBottom: 15 }}>
                                <Text style={[styles.label, { color: theme.sub }]}>PASSWORD</Text>
                                <TextInput style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]} placeholder="••••••••" placeholderTextColor={theme.placeholder} value={password} onChangeText={setPassword} secureTextEntry />
                            </View>

                            {!isLogin && (
                                <View style={{ marginBottom: 15 }}>
                                    <Text style={[styles.label, { color: theme.sub }]}>CONFIRM PASSWORD</Text>
                                    <TextInput style={[styles.input, { backgroundColor: theme.input, color: theme.text, borderColor: theme.border }]} placeholder="••••••••" placeholderTextColor={theme.placeholder} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
                                </View>
                            )}

                            {isLogin && (
                                <TouchableOpacity style={styles.forgotBtn} onPress={handleForgotPassword}>
                                    <Text style={{ color: theme.sub, fontWeight: '600', fontSize: 13 }}>Forgot Password?</Text>
                                </TouchableOpacity>
                            )}

                            <TouchableOpacity style={[styles.mainButton, { backgroundColor: theme.primary }]} onPress={handleSubmit} disabled={loading}>
                                {loading ? (
                                    <ActivityIndicator size="small" color="white" />
                                ) : (
                                    <Text style={styles.mainButtonText}>{isLogin ? "Access Dashboard →" : "Create Account →"}</Text>
                                )}
                            </TouchableOpacity>

                        </ScrollView>

                    </Animated.View>

                    {/* Footer */}
                    {!keyboardVisible && (
                        <View style={styles.bottomFixedContainer}>
                            <View style={styles.dividerContainer}>
                                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                                <Text style={[styles.dividerText, { color: theme.sub }]}>Or continue with</Text>
                                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                            </View>

                            <View style={styles.socialRow}>
                                <TouchableOpacity style={[styles.socialBtn, { backgroundColor: theme.socialBtn, borderColor: theme.socialBorder }]} onPress={() => handleSocialLogin('Google')}>
                                    <Image source={{ uri: "https://img.icons8.com/color/48/google-logo.png" }} style={{ width: 28, height: 28 }} resizeMode="contain" />
                                </TouchableOpacity>
                                
                                <TouchableOpacity style={[styles.socialBtn, { backgroundColor: theme.socialBtn, borderColor: theme.socialBorder }]} onPress={() => handleSocialLogin('Apple')}>
                                    <Ionicons name="logo-apple" size={26} color={theme.text} />
                                </TouchableOpacity>
                                
                                <TouchableOpacity style={[styles.socialBtn, { backgroundColor: theme.socialBtn, borderColor: theme.socialBorder }]} onPress={() => handleSocialLogin('Facebook')}>
                                    <Ionicons name="logo-facebook" size={26} color="#1877F2" />
                                </TouchableOpacity>
                            </View>

                            {/* 🟢 FIXED: Internal App Navigation for Links */}
                            <View style={styles.bottomLinks}>
                                <TouchableOpacity onPress={() => navigation.navigate('TermsPrivacy', { isDarkMode: isDark })}>
                                    <Text style={[styles.linkText, { color: theme.sub }]}>Terms of Service</Text>
                                </TouchableOpacity>
                                <View style={[styles.dot, { backgroundColor: theme.border }]} />
                                <TouchableOpacity onPress={() => navigation.navigate('HelpSupport', { isDarkMode: isDark })}>
                                    <Text style={[styles.linkText, { color: theme.sub }]}>Help Center</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}

                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 }, 
    
    keyboardContainer: {
        flex: 1,
    },

    mainContent: {
        flex: 1,
        paddingHorizontal: 25,
        paddingBottom: 10,
    },

    topRightContainer: { 
        position: 'absolute', 
        right: 25, 
        zIndex: 9999 
    },
    
    themeBtn: { width: 45, height: 45, borderRadius: 23, justifyContent: 'center', alignItems: 'center', borderWidth: 1, elevation: 5, shadowColor: "#000", shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.3 },
    
    glowEffect: { 
        position: 'absolute', 
        top: -100, 
        left: width / 2 - 200, 
        width: 400, 
        height: 400, 
        borderRadius: 200, 
        backgroundColor: '#5D5FEF',
    },
    
    logoContainer: { 
        alignItems: 'center', 
        marginTop: 10,
        height: 140, 
        flexShrink: 0,
        justifyContent: 'center',
        marginBottom: 25 
    },
    
    iconCluster: { width: 140, height: 80, justifyContent: 'center', alignItems: 'center', marginBottom: 5 },
    textStack: { alignItems: 'center', marginTop: 15 },
    logoText: { fontSize: 38, fontWeight: '900', letterSpacing: -1, fontStyle: 'italic' },
    subLogoText: { fontSize: 11, marginTop: 5, letterSpacing: 1, fontWeight: '700' },
    
    card: { 
        flexShrink: 1,
        borderRadius: 24, 
        paddingHorizontal: 30,
        paddingTop: 30,
        paddingBottom: 10,
        marginBottom: 10,
        overflow: 'hidden' 
    },
    
    tabContainer: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 25, flexShrink: 0 },
    tabItem: { alignItems: 'center', flex: 1, justifyContent: 'center' },
    activeTabText: { fontWeight: 'bold', fontSize: 14, marginBottom: 5 },
    activeLine: { width: 40, height: 2, borderRadius: 2 },
    inactiveTabText: { fontWeight: 'bold', fontSize: 14, paddingBottom: 7 },
    
    label: { fontSize: 10, fontWeight: 'bold', marginBottom: 8 },
    input: { borderRadius: 12, padding: 15, fontSize: 16, borderWidth: 1, height: 50 }, 
    forgotBtn: { alignSelf: 'flex-end', marginTop: 10, marginBottom: 5 },
    mainButton: { borderRadius: 14, height: 55, justifyContent: 'center', alignItems: 'center', marginTop: 20, shadowColor: "#5D5FEF", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
    mainButtonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
    
    bottomFixedContainer: {
        justifyContent: 'flex-end',
        paddingBottom: 10,
    },

    dividerContainer: { flexDirection: 'row', alignItems: 'center', marginVertical: 15 },
    dividerLine: { flex: 1, height: 1 },
    dividerText: { fontSize: 12, marginHorizontal: 10 },
    
    socialRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: 15 },
    socialBtn: { width: 55, height: 55, borderRadius: 28, justifyContent: 'center', alignItems: 'center', borderWidth: 1, elevation: 2 },
    
    bottomLinks: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: 30 },
    linkText: { fontSize: 12 },
    dot: { width: 4, height: 4, borderRadius: 2, marginHorizontal: 10 }
});