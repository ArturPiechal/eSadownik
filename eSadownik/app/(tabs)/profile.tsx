import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { User as UserIcon, Upload, Pencil, X, LogOut } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

export default function ProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  const handleLogout = async () => {
    Alert.alert(
      "Wylogowanie",
      "Czy na pewno chcesz się wylogować?",
      [
        { text: "Anuluj", style: "cancel" },
        { 
          text: "Wyloguj się", 
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase.auth.signOut();
              if (error) throw error;
              router.replace('/');
            } catch (error: any) {
              console.error("Logout Error:", error);
              Alert.alert("Błąd", "Nie udało się wylogować: " + error.message);
            }
          }
        }
      ]
    );
  };
  const [uploading, setUploading] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  const [isEditProfileModalVisible, setIsEditProfileModalVisible] = useState(false);
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editFarmName, setEditFarmName] = useState('');
  const [editLocation, setEditLocation] = useState('');

  const resetTempEditStates = () => {
    setEditOwnerName(profile?.owner_name || profile?.full_name || '');
    setEditFarmName(profile?.farm_name || '');
    setEditLocation(profile?.location || '');
  };

  const handleSaveProfile = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No active user session');

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: editOwnerName,
          farm_name: editFarmName,
          location: editLocation,
        })
        .eq('id', session.user.id);

      if (error) {
        console.error("Supabase Update Error:", error);
        Alert.alert("Błąd", "Nie udało się zaktualizować profilu");
        return;
      }

      Alert.alert("Sukces", "Profil zaktualizowany!");
      setIsEditProfileModalVisible(false);
      fetchProfile();
    } catch (err) {
      console.error("General Update Error:", err);
      Alert.alert("Błąd", "Wystąpił nieoczekiwany błąd podczas aktualizacji profilu.");
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      setProfile(data);
    }
    setLoading(false);
  };

  const handleImportCSV = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true
      });

      if (result.canceled) return;
      
      const file = result.assets[0];
      setUploading(true);
      
      const content = await FileSystem.readAsStringAsync(file.uri);
      
      // Basic CSV parser
      const rows = content.split('\n').filter(row => row.trim() !== '');
      if (rows.length <= 1) {
        Alert.alert("Błąd", "Plik jest pusty lub zawiera tylko nagłówek.");
        setUploading(false);
        return;
      }
      
      // Fetch user's sectors and chemicals for matching
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error("No session");
      
      const { data: sectors } = await supabase.from('sectors').select('id, name').eq('user_id', session.user.id);
      const { data: chemicals } = await supabase.from('chemicals').select('id, name');
      
      let successCount = 0;
      let failCount = 0;
      const validTreatments = [];
      
      // Skip header row (index 0)
      for (let i = 1; i < rows.length; i++) {
        // Handle potential quoted fields if needed, but simple split for now
        const columns = rows[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        if (columns.length < 6) {
          failCount++;
          continue;
        }
        
        // Format: Data, Kwatera, Środek, Ilość produktu, Ilość wody, Cel
        const dateRaw = columns[0];
        const sectorName = columns[1];
        const chemicalName = columns[2];
        const productAmount = parseFloat(columns[3]);
        const waterVolume = parseFloat(columns[4]);
        const purpose = columns[5];
        
        const sector = sectors?.find(s => s.name.toLowerCase() === sectorName.toLowerCase());
        const chemical = chemicals?.find(c => c.name.toLowerCase() === chemicalName.toLowerCase());
        
        if (!sector || !chemical || isNaN(productAmount) || isNaN(waterVolume)) {
          failCount++;
          continue;
        }
        
        validTreatments.push({
          user_id: session.user.id,
          sector_id: sector.id,
          chemical_id: chemical.id,
          dosage_product: productAmount,
          dosage_water: waterVolume,
          treatment_date: dateRaw,
          purpose: purpose
        });
      }
      
      if (validTreatments.length > 0) {
        const { error } = await supabase.from('treatments').insert(validTreatments);
        if (error) throw error;
        successCount = validTreatments.length;
      }
      
      if (failCount > 0) {
         Alert.alert("Zakończono", `Sukces! Zaimportowano ${successCount} historycznych zabiegów.\nOminięto ${failCount} wierszy (nierozpoznane kwatery/środki lub błędy formatu).`);
      } else {
         Alert.alert("Sukces!", `Zaimportowano ${successCount} historycznych zabiegów.`);
      }

    } catch (err: any) {
      console.error(err);
      Alert.alert("Błąd Importu", "Wystąpił problem podczas importowania pliku: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-background justify-center items-center">
        <ActivityIndicator size="large" color="#C5A07E" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView className="flex-1 px-6 pt-4">
        <Text className="text-3xl font-bold text-primary mb-8">Profil</Text>
        
        <View className="bg-card p-6 rounded-[32px] items-center mb-8 border border-white/5 shadow-sm relative">
          <View className="w-20 h-20 bg-[#122D24] rounded-full items-center justify-center mb-4 border border-[#C5A07E]/30">
            <UserIcon color="#C5A07E" size={36} />
          </View>
          <Text className="text-xl font-bold text-primary">{profile?.owner_name || profile?.full_name || 'Użytkownik'}</Text>
          <Text className="text-muted text-sm mt-1">{profile?.farm_name || 'Moje Gospodarstwo'}</Text>
          
          <TouchableOpacity 
            className="absolute top-6 right-6 bg-[#0B1F17] p-3 rounded-full"
            onPress={() => { 
              resetTempEditStates();
              setIsEditProfileModalVisible(true); 
            }}
          >
            <Pencil size={20} color="#6D6A5E" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          className="flex-row items-center justify-center p-4 rounded-2xl border border-red-900/30 bg-red-900/10 mb-8"
          onPress={handleLogout}
        >
          <LogOut color="#F87171" size={20} />
          <Text className="text-red-400 font-bold ml-2">Wyloguj się</Text>
        </TouchableOpacity>

        <Text className="text-muted text-sm uppercase font-bold tracking-widest mb-4">BETA TESTY & IMPORT</Text>
        
        <View className="bg-[#0B1A14] p-6 rounded-[32px] border border-[#2D6A4F] shadow-sm mb-12">
          <Text className="text-primary font-bold text-lg mb-2">Import historycznych zabiegów</Text>
          <Text className="text-muted text-xs leading-relaxed mb-6">
            Zaimportuj dane ze starego sezonu bezpośrednio do eSadownik, aby mieć wgląd we wszystkie zabiegi w jednym miejscu.
          </Text>
          
          <TouchableOpacity 
            onPress={handleImportCSV}
            disabled={uploading}
            className={`flex-row items-center justify-center py-4 rounded-xl border border-[#4ADE80]/30 gap-2 ${uploading ? 'bg-[#122D24]' : 'bg-[#132F22]'}`}
          >
            {uploading ? (
              <ActivityIndicator color="#4ADE80" />
            ) : (
              <>
                <Upload color="#4ADE80" size={20} />
                <Text className="text-[#4ADE80] font-bold text-sm">Importuj zabiegi z pliku (.csv)</Text>
              </>
            )}
          </TouchableOpacity>

          <View className="bg-[#122D24] p-4 rounded-xl mt-4 border border-white/5">
            <Text className="text-primary text-[10px] font-bold uppercase mb-1 text-center">Format kolumn w pliku:</Text>
            <Text className="text-muted text-xs text-center leading-relaxed">
              Data (RRRR-MM-DD), Nazwa Kwatery, Nazwa Środka, Ilość produktu (kg/L), Ilość wody (L), Cel zabiegu.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={isEditProfileModalVisible} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-[#0B1F17] rounded-t-3xl pt-8 pb-12 shadow-lg">
            <View className="flex-row justify-between items-center px-6 mb-6">
              <Text className="text-2xl font-bold text-primary">Edytuj Profil</Text>
              <TouchableOpacity onPress={() => setIsEditProfileModalVisible(false)} className="bg-card w-10 h-10 rounded-full items-center justify-center">
                <X color="#FAF9F6" size={20} />
              </TouchableOpacity>
            </View>
            <View className="px-6">
              <Text className="text-[#A19C8A] text-xs font-semibold tracking-wider mb-2 mt-2">IMIĘ I NAZWISKO WŁAŚCICIELA</Text>
              <TextInput
                value={editOwnerName}
                onChangeText={setEditOwnerName}
                placeholder="Wprowadź imię i nazwisko"
                placeholderTextColor="#6D6A5E"
                className="bg-[#0B1A14] border border-[#1B4235] rounded-xl p-4 text-[#FAF9F6] mb-3"
              />

              <Text className="text-[#A19C8A] text-xs font-semibold tracking-wider mb-2 mt-2">NAZWA SADU</Text>
              <TextInput
                value={editFarmName}
                onChangeText={setEditFarmName}
                placeholder="Wprowadź nazwę sadu"
                placeholderTextColor="#6D6A5E"
                className="bg-[#0B1A14] border border-[#1B4235] rounded-xl p-4 text-[#FAF9F6] mb-3"
              />

              <Text className="text-[#A19C8A] text-xs font-semibold tracking-wider mb-2 mt-2">LOKALIZACJA DLA POGODY (GPS LUB ADRES)</Text>
              <TextInput
                value={editLocation}
                onChangeText={setEditLocation}
                placeholder="Wprowadź lokalizację"
                placeholderTextColor="#6D6A5E"
                className="bg-[#0B1A14] border border-[#1B4235] rounded-xl p-4 text-[#FAF9F6] mb-8"
              />

              <TouchableOpacity onPress={handleSaveProfile} className="bg-[#C5A07E] rounded-full py-5 items-center justify-center shadow-lg">
                <Text className="text-primary text-lg font-bold tracking-widest">ZAPISZ PROFIL</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
