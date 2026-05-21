import { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Plus, Map, Trash2, PlusCircle } from 'lucide-react-native';
import { useRouter, Link, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';

export default function ManageSectorsScreen() {
  const router = useRouter();
  const [sectors, setSectors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      fetchSectors();
    }, [])
  );

  const fetchSectors = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      const { data, error } = await supabase
        .from('sectors')
        .select('*')
        .eq('user_id', session.user.id)
        .order('name');
      
      if (error) throw error;
      setSectors(data || []);
    } catch (error: any) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const deleteSector = async (id: string, name: string) => {
    Alert.alert(
      "Usuń kwaterę",
      `Czy na pewno chcesz usunąć kwaterę: ${name}?`,
      [
        { text: "Anuluj", style: "cancel" },
        { 
          text: "Usuń", 
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase.from('sectors').delete().eq('id', id);
            if (error) {
              Alert.alert("Błąd", error.message);
            } else {
              setSectors(prev => prev.filter(s => s.id !== id));
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {/* Header */}
      <View className="flex-row items-center px-6 pt-4 pb-6">
        <TouchableOpacity onPress={() => router.back()} className="mr-4 w-10 h-10 bg-card rounded-full items-center justify-center">
          <ChevronLeft color="#FAF9F6" size={24} />
        </TouchableOpacity>
        <Text className="text-2xl font-bold text-primary">Moje Kwatery</Text>
      </View>

      {loading ? (
        <View className="flex-1 justify-center items-center">
           <ActivityIndicator size="large" color="#C5A07E" />
        </View>
      ) : sectors.length === 0 ? (
        <View className="flex-1 justify-center items-center px-8 pb-20">
           <PlusCircle color="#A19C8A" size={100} strokeWidth={1} />
           <Text className="text-primary text-[22px] font-bold mt-8 text-center text-balance">Brak dodanych kwater.</Text>
           <Text className="text-muted text-center text-base mt-3 mb-12">Rozpocznij od powiększenia swojego sadu o pierwszą kwaterę owocową!</Text>
           
           <Link href="/add-sector" asChild>
             <TouchableOpacity className="bg-[#122D24] border border-[#2D6A4F] px-8 py-5 rounded-full shadow-lg">
               <Text className="text-[#4ADE80] font-bold text-lg tracking-widest text-center">DODAJ KWATERĘ</Text>
             </TouchableOpacity>
           </Link>
        </View>
      ) : (
        <View className="flex-1">
          <ScrollView className="flex-1 px-6 pt-2" showsVerticalScrollIndicator={false}>
            {sectors.map(sector => (
              <View key={sector.id} className="bg-card rounded-[24px] mb-4 p-5 border-l-[6px] border-l-[#2D6A4F]">
                <View className="flex-row justify-between items-start">
                  <View>
                    <Text className="text-primary text-xl font-bold">{sector.name}</Text>
                    <Text className="text-muted text-sm mt-2 font-medium">{sector.variety} • {sector.area_ha} ha</Text>
                    {sector.planted_year && (
                      <Text className="text-muted text-xs mt-1">Rok posadzenia: {sector.planted_year}</Text>
                    )}
                  </View>
                  <TouchableOpacity 
                    onPress={() => deleteSector(sector.id, sector.name)} 
                    className="w-12 h-12 bg-[#0B1F17] rounded-full items-center justify-center border border-[#EF4444]/20"
                  >
                     <Trash2 color="#EF4444" size={20} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            <View className="h-32" />
          </ScrollView>

          {/* Floating Action Button */}
          <View className="absolute bottom-8 w-full px-6">
            <Link href="/add-sector" asChild>
              <TouchableOpacity className="flex-row bg-[#C5A07E] rounded-full py-5 items-center justify-center shadow-[0_10px_30px_-5px_rgba(0,0,0,1)]">
                <Plus color="#0B1F17" size={24} className="mr-2" strokeWidth={3} />
                <Text className="text-[#0B1F17] text-xl font-extrabold tracking-widest">DODAJ NOWĄ</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
