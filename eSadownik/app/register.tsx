import { useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Leaf, Mail, Lock, User } from 'lucide-react-native';
import { useRouter, Link } from 'expo-router';
import { AuthInput } from '../components/AuthInput';
import { supabase } from '../lib/supabase';

export default function RegisterScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{name?: string, email?: string, password?: string}>({});
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    const newErrors: typeof errors = {};
    if (!name.trim()) {
      newErrors.name = "Imię i nazwisko jest wymagane.";
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Wprowadź poprawny adres e-mail.";
    }
    if (!password || password.length < 6) {
      newErrors.password = "Hasło musi mieć co najmniej 6 znaków.";
    }
    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      setLoading(true);
      const { error } = await supabase.auth.signUp({ 
        email, 
        password, 
        options: { data: { full_name: name } } 
      });
      setLoading(false);
      
      if (error) {
        Alert.alert("Błąd rejestracji", error.message);
      } else {
        // If email confirmations are OFF, Supabase automatically logs the user in upon signup.
        // We sign them out immediately so they are forced to log in manually as expected.
        await supabase.auth.signOut();
        
        Alert.alert(
          "Sukces",
          "Konto zostało utworzone! Możesz się teraz zalogować.",
          [{ text: "OK", onPress: () => router.replace('/login') }]
        );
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
            <Text className="text-4xl font-bold text-primary text-center tracking-tight">Dołącz do sadu</Text>
            <Text className="text-muted text-base mt-3 text-center">Załóż darmowe konto</Text>
          </View>

          {/* Form */}
          <AuthInput 
            label="Imię i Nazwisko"
            icon={User}
            placeholder="Artur Kowalski"
            value={name}
            onChangeText={(text) => { setName(text); setErrors(prev => ({ ...prev, name: undefined })); }}
            error={errors.name}
          />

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

          {/* Action Button */}
          <TouchableOpacity 
            onPress={handleRegister}
            disabled={loading}
            className={`rounded-full py-5 items-center justify-center mb-8 mt-2 shadow-2xl ${loading ? 'bg-[#91765c]' : 'bg-[#C5A07E]'}`}
          >
            <Text className="text-[#0B1F17] text-lg font-bold tracking-widest">
              {loading ? "TWORZENIE KONTA..." : "UTWÓRZ KONTO"}
            </Text>
          </TouchableOpacity>

          {/* Secondary Link */}
          <Link href="/login" asChild>
            <TouchableOpacity className="items-center py-4 pb-12">
              <Text className="text-muted font-medium text-[15px]">
                Masz już konto? <Text className="text-[#C5A07E] font-bold">Zaloguj się tutaj</Text>
              </Text>
            </TouchableOpacity>
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
