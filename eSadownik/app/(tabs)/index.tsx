import { View, Text, Image, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { MoreHorizontal, Plus } from 'lucide-react-native';

export default function DashboardScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView className="flex-1 px-6 mt-4" showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-3xl font-bold text-primary">Witaj, Artur</Text>
            <Text className="text-sm text-muted mt-1">Valley View Orchard</Text>
          </View>
          <View className="w-14 h-14 rounded-full overflow-hidden bg-card items-center justify-center">
             <Image 
                source={{ uri: 'https://ui-avatars.com/api/?name=Artur&background=122D24&color=FAF9F6&size=100' }} 
                className="w-14 h-14"
             />
          </View>
        </View>

        {/* Weather Card */}
        <View className="bg-card rounded-[32px] p-6 mt-8">
          <View className="flex-row justify-between">
            <View>
              <View className="flex-row items-center mb-2">
                <Feather name="sun" size={24} color="#FBBF24" />
                <Text className="text-primary font-medium ml-2 text-base">Częściowe zachmurzenie</Text>
              </View>
              <Text className="text-primary text-[56px] font-bold">18°C</Text>
            </View>

            <View className="items-end justify-start mt-1">
              <View className="flex-row items-center mb-2">
                <Ionicons name="water-outline" size={16} color="#FAF9F6" />
                <Text className="text-primary text-sm ml-2">45% Wilg.</Text>
              </View>
              <View className="flex-row items-center">
                <Feather name="wind" size={16} color="#FAF9F6" />
                <Text className="text-primary text-sm ml-2">12 km/h</Text>
              </View>
            </View>
          </View>
          
          {/* Forecast */}
          <View className="flex-row justify-between mt-8 px-2">
            <View className="items-center">
              <Text className="text-primary text-sm mb-3">Dziś</Text>
              <Feather name="sun" size={28} color="#FBBF24" />
              <View className="flex-row mt-3 items-baseline">
                <Text className="text-primary font-bold text-base mr-2">18°</Text>
                <Text className="text-muted text-sm">9°</Text>
              </View>
            </View>
            
            <View className="items-center">
              <Text className="text-primary text-sm mb-3">Jutro</Text>
              <Ionicons name="cloud" size={28} color="#81AEFF" />
              <View className="flex-row mt-3 items-baseline">
                <Text className="text-primary font-bold text-base mr-2">14°</Text>
                <Text className="text-muted text-sm">8°</Text>
              </View>
            </View>

            <View className="items-center">
              <Text className="text-primary text-sm mb-3">Śr</Text>
              <Ionicons name="cloud" size={28} color="#E2E8F0" />
              <View className="flex-row mt-3 items-baseline">
                <Text className="text-primary font-bold text-base mr-2">16°</Text>
                <Text className="text-muted text-sm">10°</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Active Sectors Header */}
        <View className="flex-row justify-between items-end mt-10 mb-5">
          <Text className="text-2xl font-bold text-primary">Aktywne Kwatery</Text>
          <TouchableOpacity>
            <Text className="text-sm font-semibold text-[#81C784]">Zobacz wszystkie {'>'}</Text>
          </TouchableOpacity>
        </View>

        {/* Card 1: Sector B */}
        <View className="bg-card rounded-[24px] mb-4 overflow-hidden border-l-[6px] border-l-[#388E3C]">
          <View className="p-5">
            <View className="flex-row justify-between items-start">
              <View>
                <Text className="text-primary text-xl font-bold">Kwatera B</Text>
                <Text className="text-muted text-sm mt-1">GALA • 2.4 ha</Text>
              </View>
              <View className="flex-row items-center bg-primary px-3 py-1.5 rounded-full">
                <View className="w-2 h-2 rounded-full bg-[#388E3C] mr-2" />
                <Text className="text-[#388E3C] text-xs font-bold">Gotowe do zbioru</Text>
              </View>
            </View>

            <View className="flex-row justify-between items-end mt-6">
              <View>
                <Text className="text-muted text-xs mb-1">Ostatni zabieg</Text>
                <Text className="text-primary text-sm font-bold">12 dni temu (Fungicyd)</Text>
              </View>
              <TouchableOpacity className="w-10 h-10 bg-accent rounded-full items-center justify-center">
                 <MoreHorizontal color="#FAF9F6" size={20} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Card 2: Sector C */}
        <View className="bg-card rounded-[24px] mb-4 overflow-hidden border-l-[6px] border-l-[#F57C00]">
          <View className="p-5">
            <View className="flex-row justify-between items-start">
              <View>
                <Text className="text-primary text-xl font-bold">Kwatera C</Text>
                <Text className="text-muted text-sm mt-1">CHAMPION • 1.8 ha</Text>
              </View>
              <View className="flex-row items-center bg-primary px-3 py-1.5 rounded-full">
                <View className="w-2 h-2 rounded-full bg-[#F57C00] mr-2" />
                <Text className="text-[#F57C00] text-xs font-bold">Karencja: 4 dni</Text>
              </View>
            </View>

            <View className="flex-row justify-between items-end mt-6">
              <View>
                <Text className="text-muted text-xs mb-1">Ostatni zabieg</Text>
                <Text className="text-primary text-sm font-bold">3 dni temu (Mospilan)</Text>
              </View>
              <TouchableOpacity className="w-10 h-10 bg-accent rounded-full items-center justify-center">
                 <MoreHorizontal color="#FAF9F6" size={20} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Card 3: Sector A */}
        <View className="bg-card rounded-[24px] mb-10 overflow-hidden border-l-[6px] border-l-[#1976D2]">
          <View className="p-5">
            <View className="flex-row justify-between items-start">
              <View>
                <Text className="text-primary text-xl font-bold">Kwatera A</Text>
                <Text className="text-muted text-sm mt-1">LIGOL • 3.1 ha</Text>
              </View>
              <View className="flex-row items-center bg-primary px-3 py-1.5 rounded-full">
                <View className="w-2 h-2 rounded-full bg-[#1976D2] mr-2" />
                <Text className="text-[#1976D2] text-xs font-bold">Monitorowanie</Text>
              </View>
            </View>

            <View className="flex-row justify-between items-end mt-6">
              <View>
                <Text className="text-muted text-xs mb-1">Ostatnie działanie</Text>
                <Text className="text-primary text-sm font-bold">Badanie gleby (Wczoraj)</Text>
              </View>
              <TouchableOpacity className="w-12 h-12 bg-[#2D6A4F] rounded-full items-center justify-center">
                <View className="bg-primary rounded-md p-0.5">
                   <Plus color="#2D6A4F" size={20} strokeWidth={3} />
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

