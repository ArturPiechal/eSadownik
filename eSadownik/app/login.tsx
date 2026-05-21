import { useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Leaf, Mail, Lock } from 'lucide-react-native';
import { useRouter, Link } from 'expo-router';
import { AuthInput } from '../components/AuthInput';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{email?: string, password?: string}>({});
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const newErrors: typeof errors = {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Wprowadź poprawny adres e-mail.";
    }
    if (!password || password.length < 6) {
      newErrors.password = "Hasło musi mieć co najmniej 6 znaków.";
    }
    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      setLoading(true);
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      
      if (error) {
        Alert.alert("Błąd logowania", error.message);
      } else {
        router.replace('/(tabs)');
      }
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView className="flex-1 px-6 pt-12" showsVerticalScrollIndicator={false}>
          {/* Logo & Header */}
          <View className="items-center mb-12">
            <View className="w-20 h-20 bg-card border border-[#FAF9F6]/5 rounded-full items-center justify-center mb-6 shadow-lg">
              <Leaf color="#C5A07E" size={40} strokeWidth={2.5} />
            </View>
            <Text className="text-4xl font-bold text-primary text-center tracking-tight">Witaj ponownie</Text>
            <Text className="text-muted text-base mt-3 text-center">Zaloguj się do swojego sadu</Text>
          </View>

          {/* Form */}
          <AuthInput 
            label="Adres E-mail"
            icon={Mail}
            placeholder="jan@kowalski.pl"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={(text) => { setEmail(text); setErrors(prev => ({ ...prev, email: undefined })); }}
            error={errors.email}
          />

          <AuthInput 
            label="Hasło"
            icon={Lock}
            placeholder="••••••••"
            secureTextEntry
            value={password}
            onChangeText={(text) => { setPassword(text); setErrors(prev => ({ ...prev, password: undefined })); }}
            error={errors.password}
          />

          <TouchableOpacity className="items-end mb-8 mt-[-8px]">
            <Text className="text-[#C5A07E] font-semibold text-[15px]">Zapomniałeś hasła?</Text>
          </TouchableOpacity>

          {/* Action Button */}
          <TouchableOpacity 
            onPress={handleLogin}
            disabled={loading}
            className={`rounded-full py-5 items-center justify-center mb-8 shadow-2xl ${loading ? 'bg-[#91765c]' : 'bg-[#C5A07E]'}`}
          >
            <Text className="text-[#0B1F17] text-lg font-bold tracking-widest">
              {loading ? "LOGOWANIE..." : "ZALOGUJ SIĘ"}
            </Text>
          </TouchableOpacity>

          {/* Secondary Link */}
          <Link href="/register" asChild>
            <TouchableOpacity className="items-center py-4 pb-12">
              <Text className="text-muted font-medium text-[15px]">
                Nie masz konta? <Text className="text-[#C5A07E] font-bold">Zarejestruj się tutaj</Text>
              </Text>
            </TouchableOpacity>
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
