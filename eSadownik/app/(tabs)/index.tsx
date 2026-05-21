import { useState, useCallback } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { MoreHorizontal, Plus } from 'lucide-react-native';
import { Link, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { differenceInDays, parseISO } from 'date-fns';

export default function DashboardScreen() {
  const [farmName, setFarmName] = useState('Valley View Orchard');
  const [firstName, setFirstName] = useState('Witaj');
  const [initials, setInitials] = useState('U');
  
  const [sectors, setSectors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [weatherData, setWeatherData] = useState<any>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      async function loadData() {
        setLoading(true);
        setWeatherLoading(true);
        const { data: { session } } = await supabase.auth.getSession();
        
        let lat = 52.2297;
        let lon = 21.0122;

        if (session?.user) {
           let fullName = session.user.user_metadata?.full_name || '';
           const { data: profile } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
           if (profile) {
             if (profile.full_name) fullName = profile.full_name;
             if (profile.farm_name) setFarmName(profile.farm_name);
             if (profile.latitude) lat = profile.latitude;
             if (profile.longitude) lon = profile.longitude;
           }
           if (fullName) {
             setFirstName(fullName.split(' ')[0]);
             setInitials(fullName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase());
           }

           const { data } = await supabase
             .from('dashboard_sectors')
             .select('*')
             .eq('user_id', session.user.id)
             .order('name');
             
           if (data) setSectors(data);
        }
        setLoading(false);

        try {
          const res = await fetch(`https://api.weatherapi.com/v1/forecast.json?key=fb7869a050904187b1f114843261805&q=${lat},${lon}&days=3&lang=pl`);
          const json = await res.json();
          setWeatherData(json);
        } catch (error) {
          console.error("Error fetching weather:", error);
        }
        setWeatherLoading(false);
      }
      loadData();
    }, [])
  );

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-background justify-center items-center" edges={['top']}>
        <ActivityIndicator size="large" color="#C5A07E" />
      </SafeAreaView>
    );
  }

  const getPolishShortDay = (dateString: string) => {
    const days = ['Niedz', 'Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob'];
    const d = new Date(dateString);
    return days[d.getDay()];
  };

  const getBadgeStyle = (status: string | null) => {
    const text = status?.toLowerCase() || '';
    if (text.startsWith('karencja')) return { bg: 'bg-[#F57C00]', text: 'text-[#F57C00]', dot: 'bg-[#F57C00]' };
    if (text === 'gotowe do zbioru') return { bg: 'bg-[#388E3C]', text: 'text-[#388E3C]', dot: 'bg-[#388E3C]' };
    return { bg: 'bg-[#1976D2]', text: 'text-[#1976D2]', dot: 'bg-[#1976D2]' };
  };

  const getDaysAgo = (dateString: string | null) => {
    if (!dateString) return null;
    const days = differenceInDays(new Date(), parseISO(dateString));
    if (days === 0) return 'Dziś';
    if (days === 1) return 'Wczoraj';
    return `${days} dni temu`;
  };

  const getBorderColor = (status: string | null) => {
    const text = status?.toLowerCase() || '';
    if (text.startsWith('karencja')) return 'border-l-[#F57C00]';
    if (text === 'gotowe do zbioru') return 'border-l-[#388E3C]';
    return 'border-l-[#1976D2]';
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView className="flex-1 px-6 mt-4" showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-3xl font-bold text-primary">Witaj, {firstName}</Text>
            <Text className="text-sm text-muted mt-1">{farmName}</Text>
          </View>
          <Link href="/profile" asChild>
            <TouchableOpacity className="w-14 h-14 rounded-full bg-card items-center justify-center border border-[#C5A07E]/30 shadow-sm">
               <Text className="text-primary font-bold text-lg">{initials}</Text>
            </TouchableOpacity>
          </Link>
        </View>

        {/* Weather Card */}
        <View className="bg-[#122D24] rounded-[32px] p-6 mt-8 shadow-sm border border-white/5">
          <Text className="text-primary text-2xl font-bold mb-6">Pogoda</Text>
          
          {weatherLoading ? (
            <View className="flex-1 justify-center items-center min-h-[180px]">
              <ActivityIndicator size="large" color="#C5A07E" />
            </View>
          ) : weatherData ? (
            <>
              {/* Current Weather Main Section */}
              <View className="flex-row justify-between items-start mb-6">
                {/* Left Side */}
                <View className="flex-1 pr-4">
                  <View className="flex-row items-end mb-1">
                    <Text className="text-primary text-[56px] font-bold leading-none">{Math.round(weatherData.current.temp_c)}°C</Text>
                    <Image source={{ uri: `https:${weatherData.current.condition.icon}` }} style={{ width: 40, height: 40, marginLeft: 8, marginBottom: 8 }} />
                  </View>
                  <Text className="text-primary font-medium text-base mb-2 flex-wrap">{weatherData.current.condition.text}</Text>
                  <Text className="text-[#81C784] text-xs font-semibold uppercase tracking-widest">Lokalizacja: Twój Sad (GPS)</Text>
                </View>

                {/* Right Side - Stats Column */}
                <View className="flex-col justify-center bg-[#0B1F17] rounded-2xl p-4 border border-[#2D6A4F]/30 shadow-sm ml-2">
                  <View className="flex-row items-center mb-3">
                    <Feather name="wind" size={18} color="#C5A07E" />
                    <Text className="text-primary text-sm font-bold ml-3">{Math.round(weatherData.current.wind_kph)} <Text className="text-muted text-xs font-normal">km/h</Text></Text>
                  </View>
                  <View className="flex-row items-center">
                    <Ionicons name="water-outline" size={18} color="#81AEFF" />
                    <Text className="text-primary text-sm font-bold ml-3">{weatherData.current.humidity}<Text className="text-muted text-xs font-normal">%</Text></Text>
                  </View>
                </View>
              </View>
              
              {/* Forecast Section */}
              <View className="border-t border-white/10 pt-5">
                <Text className="text-muted text-xs uppercase font-bold tracking-widest mb-4">Prognoza (3 dni)</Text>
                <View className="flex-row justify-between">
                  {weatherData.forecast?.forecastday?.map((day: any, index: number) => (
                    <View key={index} className="flex-1 items-center justify-center bg-[#0B1F17] rounded-2xl py-3 px-2 mx-1 border border-white/5">
                      <Text className="text-primary text-sm font-bold mb-2">
                        {index === 0 ? 'Dziś' : index === 1 ? 'Jutro' : getPolishShortDay(day.date)}
                      </Text>
                      <Image source={{ uri: `https:${day.day.condition.icon}` }} style={{ width: 36, height: 36 }} />
                      <View className="flex-row mt-2 items-center">
                        <Text className="text-primary font-bold text-sm">{Math.round(day.day.maxtemp_c)}°</Text>
                        <Text className="text-muted text-xs ml-1">/{Math.round(day.day.mintemp_c)}°</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </>
          ) : (
            <View className="flex-1 justify-center items-center min-h-[180px]">
              <Text className="text-muted">Brak danych pogodowych</Text>
            </View>
          )}
        </View>

        {/* Active Sectors Header */}
        <View className="flex-row justify-between items-end mt-10 mb-5">
          <Text className="text-2xl font-bold text-primary">Aktywne Kwatery</Text>
          <Link href={sectors.length === 0 ? "/add-sector" : "/manage-sectors"} asChild>
            <TouchableOpacity>
              <Text className="text-sm font-semibold text-[#81C784]">
                {loading ? '' : sectors.length === 0 ? 'Dodaj Kwatery >' : 'Zobacz wszystkie >'}
              </Text>
            </TouchableOpacity>
          </Link>
        </View>

        {/* Dynamic Sector Cards */}
        {sectors.length === 0 ? (
          <Text className="text-muted text-center mt-6 mb-20 text-base">Brak aktywnych kwater w sadzie.</Text>
        ) : (
          <View className="pb-10">
            {sectors.map((sector) => {
              const badgeStyle = getBadgeStyle(sector.status_text);
              const borderStyle = getBorderColor(sector.status_text);
              const daysText = getDaysAgo(sector.last_treatment_date);

              return (
                <View key={sector.id} className={`bg-card rounded-[24px] mb-4 overflow-hidden border-l-[6px] ${borderStyle}`}>
                  <View className="p-5">
                    <View className="flex-row justify-between items-start">
                      <View className="flex-1 pr-4">
                        <Text className="text-primary text-xl font-bold" numberOfLines={1}>{sector.name}</Text>
                        <Text className="text-muted text-sm mt-1">{sector.variety} • {sector.area_ha} ha</Text>
                      </View>
                      <View className="flex-row items-center bg-primary px-3 py-1.5 rounded-full">
                        <View className={`w-2 h-2 rounded-full mr-2 ${badgeStyle.dot}`} />
                        <Text className={`${badgeStyle.text} text-xs font-bold`}>{sector.status_text || 'Monitorowanie'}</Text>
                      </View>
                    </View>

                    <View className="flex-row justify-between items-end mt-6">
                      <View>
                        <Text className="text-muted text-xs mb-1">Ostatni zabieg</Text>
                        {daysText ? (
                          <Text className="text-primary text-sm font-bold">{daysText} ({sector.last_chemical_name || 'Nieznany środek'})</Text>
                        ) : (
                          <Text className="text-primary text-sm font-bold text-muted">Brak przypisanych zabiegów</Text>
                        )}
                      </View>
                      <Link href={{ pathname: '/add-treatment', params: { sectorId: sector.id } }} asChild>
                        <TouchableOpacity className="w-12 h-12 bg-[#0B1F17] rounded-full items-center justify-center border border-white/5">
                          <Plus color="#FAF9F6" size={20} strokeWidth={2.5} />
                        </TouchableOpacity>
                      </Link>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

