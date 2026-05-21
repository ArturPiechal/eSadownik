import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LogOut, ChevronLeft, MapPin } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

export default function ProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [farmName, setFarmName] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) throw new Error('Not logged in');
      
      setEmail(session.user.email || '');
      setFullName(session.user.user_metadata?.full_name || '');

      const { data, error, status } = await supabase
        .from('profiles')
        .select(`full_name, farm_name`)
        .eq('id', session.user.id)
        .single();

      if (error && status !== 406) {
        throw error;
      }

      if (data) {
        setFullName(data.full_name || session.user.user_metadata?.full_name || '');
        setFarmName(data.farm_name || '');
      }
    } catch (error) {
      if (error instanceof Error) {
        console.log(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const updateFarmName = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      const { error } = await supabase.from('profiles').upsert({
        id: session.user.id,
        farm_name: farmName,
        full_name: fullName, 
      });

      if (error) {
         Alert.alert("Błąd", "Nie udało się zaktualizować (sprawdź reguły RLS w bazie Supabase).");
         console.log(error);
      } else {
         Alert.alert("Zapisano", "Nazwa gospodarstwa została pomyślnie zaktualizowana!");
      }
    } catch (error) {
      console.log(error);
    }
  }

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Błąd", error.message);
  };

  const handleUpdateLocation = async () => {
    try {
      setLocationLoading(true);
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert("Brak uprawnień", "Odmówiono dostępu do lokalizacji.");
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('Not logged in');

      const { error } = await supabase.from('profiles').upsert({
        id: session.user.id,
        latitude,
        longitude
      });

      if (error) {
        Alert.alert("Błąd", "Nie udało się zaktualizować lokalizacji w bazie.");
        console.log(error);
      } else {
        Alert.alert("Lokalizacja zaktualizowana pomyślnie!", `Twoje nowe współrzędne: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      }
    } catch (error) {
      console.log(error);
      Alert.alert("Błąd", "Wystąpił nieoczekiwany problem podczas pobierania lokalizacji.");
    } finally {
      setLocationLoading(false);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {/* Header */}
      <View className="flex-row items-center px-6 pt-4 pb-6">
        <TouchableOpacity onPress={() => router.back()} className="mr-4 w-10 h-10 bg-card rounded-full items-center justify-center">
          <ChevronLeft color="#FAF9F6" size={24} />
        </TouchableOpacity>
        <Text className="text-2xl font-bold text-primary">Profil Użytkownika</Text>
      </View>

      <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
        {loading ? (
           <ActivityIndicator size="large" color="#C5A07E" className="mt-12" />
        ) : (
          <>
            {/* Avatar Section */}
            <View className="items-center mb-10">
              <View className="w-24 h-24 bg-[#C5A07E] rounded-full items-center justify-center mb-4 shadow-lg border-4 border-card">
                <Text className="text-3xl font-bold text-[#0B1F17]">{getInitials(fullName)}</Text>
              </View>
              <Text className="text-2xl font-bold text-primary text-center">{fullName || 'Użytkownik'}</Text>
              <Text className="text-muted text-base mt-1">{email}</Text>
            </View>

            {/* General Info */}
            <Text className="text-muted text-xs uppercase font-bold tracking-widest mb-3 ml-2">Dane Osobiste</Text>
            <View className="bg-card rounded-3xl p-5 mb-8">
              <View className="mb-4">
                <Text className="text-muted text-sm mb-1">Imię i Nazwisko</Text>
                <Text className="text-primary text-lg font-bold">{fullName || 'Brak imienia'}</Text>
              </View>
              <View className="h-[1px] bg-white/5 mb-4" />
              <View>
                <Text className="text-muted text-sm mb-1">Adres E-mail</Text>
                <Text className="text-primary text-lg font-bold">{email}</Text>
              </View>
            </View>

            {/* Farm Settings */}
            <Text className="text-muted text-xs uppercase font-bold tracking-widest mb-3 ml-2">Ustawienia Sadu</Text>
            <View className="bg-card rounded-3xl p-5 mb-8">
              <Text className="text-muted text-sm mb-2">Nazwa Gospodarstwa</Text>
              <TextInput
                value={farmName}
                onChangeText={setFarmName}
                onBlur={updateFarmName}
                onSubmitEditing={updateFarmName}
                returnKeyType="done"
                placeholder="Wpisz nazwę gospodarstwa..."
                placeholderTextColor="#A19C8A"
                className="text-primary text-lg font-bold border-b border-white/5 pb-2 mb-6"
              />

              <TouchableOpacity 
                onPress={handleUpdateLocation}
                disabled={locationLoading}
                className="flex-row items-center justify-between bg-[#122D24] border border-[#2D6A4F]/50 rounded-2xl p-4"
              >
                <View className="flex-row items-center">
                  <MapPin color="#C5A07E" size={20} />
                  <Text className="text-primary font-bold ml-3 text-base">Ustaw lokalizację sadu (GPS)</Text>
                </View>
                {locationLoading ? (
                  <ActivityIndicator size="small" color="#C5A07E" />
                ) : null}
              </TouchableOpacity>
            </View>

            {/* App Settings Placeholder */}
            <Text className="text-muted text-xs uppercase font-bold tracking-widest mb-3 ml-2">Aplikacja</Text>
            <View className="bg-card rounded-3xl p-5 mb-12">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-primary text-lg font-bold">Język (Language)</Text>
                <Text className="text-muted">Polski</Text>
              </View>
              <View className="h-[1px] bg-white/5 mb-4" />
              <View className="flex-row justify-between items-center">
                <Text className="text-primary text-lg font-bold">Powiadomienia</Text>
                <Text className="text-[#C5A07E] font-medium">Włączone</Text>
              </View>
            </View>

            {/* Logout Button */}
            <TouchableOpacity 
              onPress={handleSignOut}
              className="flex-row items-center justify-center bg-card border border-red-500/20 rounded-full py-5 mb-12 shadow-sm"
            >
              <LogOut color="#EF4444" size={20} className="mr-3" />
              <Text className="text-red-500 font-bold text-lg tracking-widest ml-2">WYLOGUJ SIĘ</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
