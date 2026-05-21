import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Alert, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';

const FRUIT_TYPES = ['Jabłka', 'Gruszki', 'Śliwki'];

export default function AddSectorScreen() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [selectedFruitType, setSelectedFruitType] = useState(FRUIT_TYPES[0]);
  const [availableVarieties, setAvailableVarieties] = useState<string[]>([]);
  const [variety, setVariety] = useState('');
  const [area, setArea] = useState('');
  const [plantingYear, setPlantingYear] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingVarieties, setLoadingVarieties] = useState(false);

  useEffect(() => {
    async function loadVarieties() {
      setLoadingVarieties(true);
      const { data, error } = await supabase
        .from('fruit_catalog')
        .select('variety_name')
        .eq('fruit_type', selectedFruitType);
        
      if (!error && data) {
        const varieties = data.map(d => d.variety_name);
        setAvailableVarieties(varieties);
        if (varieties.length > 0) {
          setVariety(varieties[0]);
        } else {
          setVariety('');
        }
      } else {
        setAvailableVarieties([]);
        setVariety('');
      }
      setLoadingVarieties(false);
    }
    loadVarieties();
  }, [selectedFruitType]);

  const handleSave = async () => {
    if (!name || !area || !plantingYear) {
      Alert.alert('Błąd', 'Proszę wypełnić wszystkie pola.');
      return;
    }

    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('Nie jesteś zalogowany.');

      const { error } = await supabase.from('sectors').insert({
        user_id: session.user.id,
        name,
        fruit_type: selectedFruitType,
        variety,
        area_ha: parseFloat(area),
        planted_year: parseInt(plantingYear, 10),
      });

      if (error) throw error;

      Alert.alert('Sukces', 'Kwatera została pomyślnie dodana do sadu.', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e: any) {
      Alert.alert('Błąd', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        
        {/* Header */}
        <View className="flex-row items-center px-6 pt-4 pb-6">
          <TouchableOpacity onPress={() => router.back()} className="mr-4 w-10 h-10 bg-card rounded-full items-center justify-center">
            <ChevronLeft color="#FAF9F6" size={24} />
          </TouchableOpacity>
          <Text className="text-2xl font-bold text-primary">Dodaj Kwaterę</Text>
        </View>

        <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
          {/* Name */}
          <View className="mb-6">
            <Text className="text-muted text-sm uppercase font-bold tracking-widest mb-2">Nazwa kwatery</Text>
            <TextInput 
              className="bg-card w-full rounded-2xl px-5 h-[56px] border border-[#FAF9F6]/10 text-primary font-bold text-[17px]"
              placeholder="Np. Kwatera A"
              placeholderTextColor="#A19C8A"
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* Fruit Type */}
          <View className="mb-6">
            <Text className="text-muted text-sm uppercase font-bold tracking-widest mb-2">Gatunek Owocu</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row py-1">
              {FRUIT_TYPES.map(ft => (
                <TouchableOpacity 
                  key={ft}
                  onPress={() => setSelectedFruitType(ft)}
                  className={`px-5 py-3 rounded-full mr-3 border shadow-sm ${selectedFruitType === ft ? 'bg-[#122D24] border-[#4ADE80]' : 'bg-card border-[#FAF9F6]/5'}`}
                >
                  <Text className={`font-bold ${selectedFruitType === ft ? 'text-[#4ADE80]' : 'text-primary'}`}>{ft}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Variety */}
          <View className="mb-6">
            <Text className="text-muted text-sm uppercase font-bold tracking-widest mb-2">Odmiana</Text>
            {loadingVarieties ? (
              <View className="flex-row items-center py-4">
                <ActivityIndicator size="small" color="#C5A07E" />
                <Text className="text-muted ml-3">Ładowanie odmian...</Text>
              </View>
            ) : availableVarieties.length === 0 ? (
              <Text className="text-muted py-2">Brak dostępnych odmian.</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row py-1">
                {availableVarieties.map(v => (
                  <TouchableOpacity 
                    key={v}
                    onPress={() => setVariety(v)}
                    className={`px-5 py-3 rounded-full mr-3 border shadow-sm ${variety === v ? 'bg-[#122D24] border-[#4ADE80]' : 'bg-card border-[#FAF9F6]/5'}`}
                  >
                    <Text className={`font-bold ${variety === v ? 'text-[#4ADE80]' : 'text-primary'}`}>{v}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Area */}
          <View className="mb-6">
            <Text className="text-muted text-sm uppercase font-bold tracking-widest mb-2">Powierzchnia (ha)</Text>
            <TextInput 
              className="bg-card w-full rounded-2xl px-5 h-[56px] border border-[#FAF9F6]/10 text-primary font-bold text-[17px]"
              placeholder="Np. 1.25"
              placeholderTextColor="#A19C8A"
              keyboardType="numeric"
              value={area}
              onChangeText={setArea}
            />
          </View>

          {/* Planting Year */}
          <View className="mb-8">
            <Text className="text-muted text-sm uppercase font-bold tracking-widest mb-2">Rok Posadzenia</Text>
            <TextInput 
              className="bg-card w-full rounded-2xl px-5 h-[56px] border border-[#FAF9F6]/10 text-primary font-bold text-[17px]"
              placeholder="Np. 2015"
              placeholderTextColor="#A19C8A"
              keyboardType="numeric"
              value={plantingYear}
              onChangeText={setPlantingYear}
            />
          </View>

          {/* Action Button */}
          <TouchableOpacity 
            onPress={handleSave}
            disabled={loading}
            className={`rounded-full py-5 items-center justify-center mb-12 shadow-2xl ${loading ? 'bg-[#91765c]' : 'bg-[#C5A07E]'}`}
          >
            <Text className="text-[#0B1F17] text-lg font-bold tracking-widest">
              {loading ? "ZAPISYWANIE..." : "ZAPISZ KWATERĘ"}
            </Text>
          </TouchableOpacity>
        </ScrollView>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
