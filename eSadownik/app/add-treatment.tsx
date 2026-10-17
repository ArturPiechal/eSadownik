import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Modal, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, Minus, Plus, X, Check } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';

export default function AddTreatmentScreen() {
  const router = useRouter();
  const { sectorId } = useLocalSearchParams();

  const [sectors, setSectors] = useState<any[]>([]);
  const [selectedSector, setSelectedSector] = useState<any>(null);
  const [chemicals, setChemicals] = useState<any[]>([]);
  const [selectedChemical, setSelectedChemical] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: sectorsData } = await supabase
          .from('dashboard_sectors')
          .select('*')
          .eq('user_id', session.user.id)
          .order('name');
          
        if (sectorsData && sectorsData.length > 0) {
          setSectors(sectorsData);
          
          if (sectorId) {
            const match = sectorsData.find((s: any) => String(s.id) === String(sectorId));
            setSelectedSector(match || sectorsData[0]);
          } else {
            setSelectedSector(sectorsData[0]);
          }
        }

        const { data: chemicalsData } = await supabase
          .from('chemicals')
          .select('*')
          .order('name');

        if (chemicalsData && chemicalsData.length > 0) {
          setChemicals(chemicalsData);
          setSelectedChemical(chemicalsData[0]);
        }
      }
      setLoading(false);
    }
    loadData();
  }, [sectorId]);
  
  const [isSectorModalVisible, setIsSectorModalVisible] = useState(false);
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);

  const [productAmount, setProductAmount] = useState(0.36);
  const [waterVolume, setWaterVolume] = useState(900);
  const [purpose, setPurpose] = useState('');

  const handleIncreaseProduct = () => setProductAmount((p) => +(p + 0.01).toFixed(2));
  const handleDecreaseProduct = () => setProductAmount((p) => Math.max(0, +(p - 0.01).toFixed(2)));

  const handleIncreaseWater = () => setWaterVolume((w) => w + 50);
  const handleDecreaseWater = () => setWaterVolume((w) => Math.max(50, w - 50));

  const concentration = (productAmount / waterVolume) * 100;

  const handleSave = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No active user session');

      const payload = {
        user_id: session.user.id,
        sector_id: selectedSector.id,
        chemical_id: selectedChemical.id,
        dosage_product: parseFloat(String(productAmount)),
        dosage_water: parseFloat(String(waterVolume)),
        concentration: parseFloat(String(concentration)),
        purpose: purpose,
        treatment_date: new Date().toISOString()
      };

      const { error } = await supabase.from('treatments').insert(payload);

      if (error) {
        console.error("Supabase Insert Error:", error);
        Alert.alert("Błąd", "Nie udało się zapisać zabiegu do bazy danych.");
        return;
      }

      Alert.alert(
        "Sukces",
        `Zabieg zapisany! Rozpoczęto okres karencji dla ${selectedSector?.name?.split(':')[0] || 'Kwatery'}.`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (err) {
      console.error("General Save Error:", err);
      Alert.alert("Błąd", "Wystąpił nieoczekiwany błąd.");
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-background justify-center items-center" edges={['top']}>
        <ActivityIndicator size="large" color="#C5A07E" />
      </SafeAreaView>
    );
  }

  if (!selectedSector) {
    return (
      <SafeAreaView className="flex-1 bg-background justify-center items-center px-6" edges={['top']}>
        <Text className="text-muted text-lg text-center mb-4">Brak aktywnych kwater.</Text>
        <TouchableOpacity onPress={() => router.back()} className="bg-card px-6 py-3 rounded-full">
          <Text className="text-primary font-bold">Wróć</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-1 relative">
        <ScrollView className="flex-1 px-6 pt-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Header */}
        <Text className="text-3xl font-bold text-primary mb-8">Nowy Zabieg</Text>

        {/* Section: Sector & Product */}
        <View className="mb-8">
          <Text className="text-muted text-sm uppercase font-bold mb-2 tracking-widest">KWATERA</Text>
          <TouchableOpacity 
            onPress={() => setIsSectorModalVisible(true)}
            className="bg-card flex-row items-center justify-between p-5 rounded-3xl mb-4"
          >
            <Text className="text-primary font-bold text-lg">{selectedSector.name}</Text>
            <ChevronDown color="#FAF9F6" size={20} />
          </TouchableOpacity>

          <Text className="text-muted text-sm uppercase font-bold mb-2 mt-2 tracking-widest">ŚRODEK OCHRONY</Text>
          <TouchableOpacity 
            onPress={() => setIsProductModalVisible(true)}
            className="bg-card flex-row items-center justify-between p-5 rounded-3xl mb-4"
          >
            <Text className="text-primary font-bold text-lg">{selectedChemical?.name || 'Wybierz preparat'}</Text>
            <ChevronDown color="#FAF9F6" size={20} />
          </TouchableOpacity>

          <Text className="text-[#A19C8A] text-xs font-semibold tracking-wider mb-2 mt-2">ZWALCZANY AGROFAG / CEL (WYMÓG PIORIN)</Text>
          <TextInput
            value={purpose}
            onChangeText={setPurpose}
            placeholder="np. Parch jabłoni, Owocówka..."
            placeholderTextColor="#6D6A5E"
            className="bg-[#0B1A14] border border-[#1B4235] rounded-xl p-4 text-[#FAF9F6] mb-3"
          />
        </View>

        {/* Section: Dosage Calculator */}
        <View className="bg-card rounded-[32px] pt-8 pb-8 px-6 mb-8">
          <Text className="text-primary text-xl font-bold mb-8 ml-2">Kalkulator Dawkowania</Text>

          <View className="flex-row justify-between mb-6">
            {/* Stepper 1: Product */}
            <View className="w-[48%] bg-[#0B1F17] rounded-3xl p-4 items-center">
              <Text className="text-muted text-[10px] uppercase font-bold mb-3 tracking-widest text-center">PRODUKT (KG)</Text>
              <View className="flex-row items-center justify-between w-full px-1">
                <TouchableOpacity onPress={handleDecreaseProduct} className="w-10 h-10 bg-card rounded-full items-center justify-center">
                  <Minus color="#FAF9F6" size={18} />
                </TouchableOpacity>
                <Text className="text-primary text-lg font-bold">{productAmount}</Text>
                <TouchableOpacity onPress={handleIncreaseProduct} className="w-10 h-10 bg-card rounded-full items-center justify-center">
                  <Plus color="#FAF9F6" size={18} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Stepper 2: Water */}
            <View className="w-[48%] bg-[#0B1F17] rounded-3xl p-4 items-center">
              <Text className="text-muted text-[10px] uppercase font-bold mb-3 tracking-widest text-center">WODA (L)</Text>
              <View className="flex-row items-center justify-between w-full px-1">
                <TouchableOpacity onPress={handleDecreaseWater} className="w-10 h-10 bg-card rounded-full items-center justify-center">
                  <Minus color="#FAF9F6" size={18} />
                </TouchableOpacity>
                <Text className="text-primary text-lg font-bold">{waterVolume}</Text>
                <TouchableOpacity onPress={handleIncreaseWater} className="w-10 h-10 bg-card rounded-full items-center justify-center">
                  <Plus color="#FAF9F6" size={18} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Results Badge */}
          <View className="bg-[#2D6A4F] rounded-2xl p-3 items-center">
            <Text className="text-primary font-bold text-xs tracking-widest text-center">
              OBLICZONE STĘŻENIE: {concentration.toFixed(2)}%
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Action Button */}
      <View className="absolute bottom-0 w-full px-6 pb-8 pt-4 bg-background">
        <TouchableOpacity onPress={handleSave} className="bg-[#C5A07E] rounded-full py-5 items-center justify-center shadow-lg">
          <Text className="text-primary text-lg font-bold tracking-widest">ZAPISZ ZABIEG</Text>
        </TouchableOpacity>
      </View>
      </View>

      {/* Sector Modal */}
      <Modal visible={isSectorModalVisible} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-[#0B1F17] rounded-t-3xl pt-8 pb-12 max-h-[80%] shadow-lg">
            <View className="flex-row justify-between items-center px-6 mb-6">
              <Text className="text-2xl font-bold text-primary">Wybierz Kwaterę</Text>
              <TouchableOpacity onPress={() => setIsSectorModalVisible(false)} className="bg-card w-10 h-10 rounded-full items-center justify-center">
                <X color="#FAF9F6" size={20} />
              </TouchableOpacity>
            </View>
            <ScrollView className="px-6" showsVerticalScrollIndicator={false}>
              {sectors.map(sector => (
                <TouchableOpacity
                  key={sector.id}
                  onPress={() => {
                    setSelectedSector(sector);
                    setIsSectorModalVisible(false);
                  }}
                  className={`p-5 rounded-3xl mb-3 flex-row justify-between items-center ${selectedSector.id === sector.id ? 'bg-[#122D24] border border-[#2D6A4F]' : 'bg-card'}`}
                >
                  <View>
                    <Text className="text-primary font-bold text-lg">{sector.name}</Text>
                    <Text className="text-muted mt-1 font-medium">{sector.area_ha} ha</Text>
                  </View>
                  {selectedSector.id === sector.id && <Check color="#4ADE80" size={24} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Product Modal */}
      <Modal visible={isProductModalVisible} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-[#0B1F17] rounded-t-3xl pt-8 pb-12 max-h-[80%] shadow-lg">
            <View className="flex-row justify-between items-center px-6 mb-6">
              <Text className="text-2xl font-bold text-primary">Wybierz Preparat</Text>
              <TouchableOpacity onPress={() => setIsProductModalVisible(false)} className="bg-card w-10 h-10 rounded-full items-center justify-center">
                <X color="#FAF9F6" size={20} />
              </TouchableOpacity>
            </View>
            <ScrollView className="px-6" showsVerticalScrollIndicator={false}>
              {chemicals.map(chemical => (
                <TouchableOpacity
                  key={chemical.id}
                  onPress={() => {
                    setSelectedChemical(chemical);
                    setIsProductModalVisible(false);
                  }}
                  className={`p-5 rounded-3xl mb-3 flex-row justify-between items-center ${selectedChemical?.id === chemical.id ? 'bg-[#122D24] border border-[#2D6A4F]' : 'bg-card'}`}
                >
                  <Text className="text-primary font-bold text-lg">{chemical.name}</Text>
                  {selectedChemical?.id === chemical.id && <Check color="#4ADE80" size={24} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}
