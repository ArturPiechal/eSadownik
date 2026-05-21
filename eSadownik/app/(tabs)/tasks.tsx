import { useState, useCallback } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, Modal, TextInput, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Info, Clock, CheckCircle2, Plus, X, ChevronDown, Check, TriangleAlert, Target, CloudAlert, Wind, Droplets } from 'lucide-react-native';
import * as Location from 'expo-location';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../../lib/supabase';
import { format, isPast, isToday, isTomorrow, isThisWeek, parseISO, startOfDay, isBefore } from 'date-fns';
import { pl } from 'date-fns/locale';

export default function TasksScreen() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [filter, setFilter] = useState<'active' | 'completed'>('active');
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [weatherData, setWeatherData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Modal and Form states
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isSelectingSector, setIsSelectingSector] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [sectors, setSectors] = useState<any[]>([]);
  const [selectedSector, setSelectedSector] = useState<any>(null);
  const [taskDate, setTaskDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTasks = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    
    if (session?.user) {
      // 1. Fetch user's sectors
      const { data: sectorsData } = await supabase
        .from('sectors')
        .select('*')
        .eq('user_id', session.user.id);
      
      if (sectorsData) {
        setSectors(sectorsData);
      }

      // Fetch Live Location
      let lat = 52.2297;
      let lon = 21.0122;
      
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({});
          lat = location.coords.latitude;
          lon = location.coords.longitude;
        }
      } catch (err) {
        console.error("Location error:", err);
      }

      try {
        const res = await fetch(`https://api.weatherapi.com/v1/forecast.json?key=fb7869a050904187b1f114843261805&q=${lat},${lon}&days=1&lang=pl`);
        const wData = await res.json();
        setWeatherData(wData);
      } catch (e) {
        console.error("Weather fetch error:", e);
      }

      // 2. Fetch automatic tasks
      const { data: autoTasks, error: autoError } = await supabase
        .from('automatic_tasks')
        .select('*')
        .eq('user_id', session.user.id);

      // 3. Fetch user tasks
      const { data: manualTasks, error: manualError } = await supabase
        .from('user_tasks')
        .select('*')
        .eq('user_id', session.user.id);

      if (autoError) console.error("Error fetching auto tasks:", autoError);
      if (manualError) console.error("Error fetching manual tasks:", manualError);

      let combinedTasks: any[] = [];

      if (autoTasks) {
        combinedTasks = [...autoTasks];
      }

      if (manualTasks) {
        const mappedManualTasks = manualTasks.map(item => {
          const matchingSector = sectorsData?.find(s => s.id === item.sector_id);
          return {
            id: `manual_${item.id}`,
            title: item.title,
            sector_id: item.sector_id,
            sector_name: matchingSector ? matchingSector.name : null,
            why_reason: '',
            info_source: 'Zadanie własne użytkownika',
            due_date: item.due_date,
            is_completed: item.is_completed || false
          };
        });
        combinedTasks = [...combinedTasks, ...mappedManualTasks];
      }

      // Sort by due_date ascending
      combinedTasks.sort((a, b) => {
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      });

      setTasks(combinedTasks);
    }
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchTasks();
    }, [])
  );

  const getBadgeStyle = (dateString: string) => {
    if (!dateString) return 'border-white/5 text-primary';
    const date = parseISO(dateString);
    if (isToday(date) || isPast(date)) {
      return 'border-[#F57C00]/50 text-[#F57C00]';
    }
    return 'border-white/5 text-primary';
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Brak daty';
    return format(parseISO(dateString), 'dd.MM.yyyy');
  };

  const handleCloseModal = () => {
    setIsModalVisible(false);
    setTaskTitle('');
    setSelectedSector(null);
    setTaskDate(format(new Date(), 'yyyy-MM-dd'));
    setIsSelectingSector(false);
    setShowDatePicker(false);
  };

  const handleToggleCompletion = async (taskId: string, currentStatus: boolean) => {
    if (!taskId.startsWith('manual_')) return;

    const rawId = taskId.replace('manual_', '');
    try {
      const { error } = await supabase
        .from('user_tasks')
        .update({ is_completed: !currentStatus })
        .eq('id', rawId);

      if (error) throw error;
      
      await fetchTasks();
    } catch (err) {
      console.error("Error toggling completion:", err);
      Alert.alert("Błąd", "Nie udało się zaktualizować statusu zadania.");
    }
  };

  const filteredTasks = tasks
    .filter(t => filter === 'active' ? !t.is_completed : t.is_completed)
    .filter(t => selectedSectorId === null ? true : t.sector_id === selectedSectorId)
    .sort((a, b) => {
      if (!a.due_date) return filter === 'active' ? 1 : -1;
      if (!b.due_date) return filter === 'active' ? -1 : 1;
      const diff = new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      return filter === 'active' ? diff : -diff;
    });

  const groupTasks = (tasksToGroup: any[]) => {
    const today = startOfDay(new Date());

    const groups: { title: string, data: any[] }[] = [
      { title: 'ZALEGŁE', data: [] },
      { title: 'DZIŚ', data: [] },
      { title: 'JUTRO', data: [] },
      { title: 'W TYM TYGODNIU', data: [] },
      { title: 'PÓŹNIEJ', data: [] },
    ];

    tasksToGroup.forEach(task => {
      if (!task.due_date) {
        groups[4].data.push(task);
        return;
      }

      const date = parseISO(task.due_date);
      const dateStart = startOfDay(date);

      if (isBefore(dateStart, today)) {
        groups[0].data.push(task);
      } else if (isToday(date)) {
        groups[1].data.push(task);
      } else if (isTomorrow(date)) {
        groups[2].data.push(task);
      } else if (isThisWeek(date, { weekStartsOn: 1 })) {
        groups[3].data.push(task);
      } else {
        groups[4].data.push(task);
      }
    });

    return groups.filter(g => g.data.length > 0);
  };

  const evaluateWeatherWindow = (weather: any) => {
    if (!weather?.current || !weather?.forecast?.forecastday?.[0]) return null;
    const wind = weather.current.wind_kph;
    const rainChance = weather.forecast.forecastday[0].day.daily_chance_of_rain;
    const precip = weather.current.precip_mm;

    if (wind > 12 || rainChance > 30 || precip > 0) {
      return { 
        isIdeal: false, 
        text: "Niekorzystnie:",
        windText: `${wind} km/h`,
        rainText: `${Math.max(rainChance, precip > 0 ? 100 : 0)}% opadów`
      };
    }
    return { 
      isIdeal: true, 
      text: "Idealne okno:",
      windText: `${wind} km/h`,
      rainText: "0% opadów"
    };
  };

  const renderTaskCard = (item: any) => {
    const isTaskToday = item.due_date ? isToday(parseISO(item.due_date)) : false;
    const weatherEval = (isTaskToday && !item.is_completed && weatherData) ? evaluateWeatherWindow(weatherData) : null;

    return (
      <View key={item.id} className={`bg-[#122D24] rounded-[32px] p-5 mb-5 flex-col justify-between border border-white/5 shadow-sm overflow-hidden ${item.is_completed ? 'opacity-60' : ''}`}>
      {/* Top Row Section */}
      <View className="flex-row justify-between items-start w-full mb-4">
        {/* Left Column (Text Content) */}
        <View className="flex-1 pr-2">
          <View className="mb-5">
            <Text className="text-primary text-xl font-bold">{item.title}</Text>
            {item.sector_name ? (
              <Text className="text-muted text-sm mt-1">{item.sector_name}</Text>
            ) : null}
          </View>

          {/* Why Section */}
          {item.why_reason ? (
            <View>
              <Text className="text-muted text-[10px] uppercase font-bold tracking-widest mb-1">DLACZEGO</Text>
              <Text className="text-primary text-sm leading-relaxed">{item.why_reason}</Text>
            </View>
          ) : null}
        </View>

        {/* Right Column (Status & Date) */}
        {item.id.startsWith('manual_') ? (
          <TouchableOpacity 
            onPress={() => handleToggleCompletion(item.id, item.is_completed)}
            className="flex-col items-end"
          >
            <View className={`flex-row items-center justify-center gap-1.5 bg-[#0B1F17] px-3 py-1.5 rounded-full border ${item.is_completed ? 'border-[#4ADE80]/30' : getBadgeStyle(item.due_date).split(' text-')[0]}`}>
              {item.is_completed ? (
                <CheckCircle2 color="#4ADE80" size={14} />
              ) : (
                <Clock color={getBadgeStyle(item.due_date).includes('text-[#F57C00]') ? '#F57C00' : '#FAF9F6'} size={14} />
              )}
              <Text 
                numberOfLines={1}
                className={`font-bold text-[10px] ${item.is_completed ? 'text-[#4ADE80]' : (getBadgeStyle(item.due_date).match(/text-\[[^\]]+\]/)?.[0] || 'text-primary')}`}
              >
                {formatDate(item.due_date)}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View className="flex-col items-end">
            <View className={`flex-row items-center justify-center gap-1.5 bg-[#0B1F17] px-3 py-1.5 rounded-full border ${item.is_completed ? 'border-[#4ADE80]/30' : getBadgeStyle(item.due_date).split(' text-')[0]}`}>
              {item.is_completed ? (
                <CheckCircle2 color="#4ADE80" size={14} />
              ) : (
                <Clock color={getBadgeStyle(item.due_date).includes('text-[#F57C00]') ? '#F57C00' : '#FAF9F6'} size={14} />
              )}
              <Text 
                numberOfLines={1}
                className={`font-bold text-[10px] ${item.is_completed ? 'text-[#4ADE80]' : (getBadgeStyle(item.due_date).match(/text-\[[^\]]+\]/)?.[0] || 'text-primary')}`}
              >
                {formatDate(item.due_date)}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Smart Weather Banner */}
      {weatherEval && (
        <View className={`flex-row flex-wrap items-center w-full p-3 rounded-xl mt-2 mb-2 gap-1 bg-[#0B1A14] border border-dashed ${weatherEval.isIdeal ? 'border-green-500/40' : 'border-orange-500/40'}`}>
          {weatherEval.isIdeal ? <Target color="#4ADE80" size={16} /> : <CloudAlert color="#fb923c" size={16} />}
          <Text className={`font-medium text-sm ml-1 ${weatherEval.isIdeal ? 'text-green-400' : 'text-orange-400'}`}>
            {weatherEval.text}
          </Text>
          <Wind color={weatherEval.isIdeal ? "#4ade80" : "#fb923c"} size={14} className="ml-1" />
          <Text className={`font-medium text-sm ${weatherEval.isIdeal ? 'text-green-400' : 'text-orange-400'}`}>
            {weatherEval.windText} |
          </Text>
          <Droplets color={weatherEval.isIdeal ? "#4ade80" : "#fb923c"} size={14} className="ml-1" />
          <Text className={`font-medium text-sm ${weatherEval.isIdeal ? 'text-green-400' : 'text-orange-400'}`}>
            {weatherEval.rainText}
          </Text>
        </View>
      )}

      {/* Source Section (Full Width Bottom) */}
      <View className={`w-full flex-row items-center px-4 py-3 rounded-xl mt-2 gap-3 ${
        item.is_completed 
          ? 'bg-[#132F22] border border-[#4ADE80]/20' 
          : 'bg-[#162A1F] border border-[#F57C00]/20'
      }`}>
        <Info color={item.is_completed ? '#4ADE80' : '#F57C00'} size={16} />
        <View className="flex-1 justify-center">
          <Text className="text-muted text-[10px] uppercase font-bold tracking-widest mb-0.5">ŹRÓDŁO</Text>
          <Text className="text-primary text-xs font-semibold">{item.info_source || 'Automatyczny system eSadownik'}</Text>
        </View>
      </View>
    </View>
  );
  };

  const handleSaveTask = async () => {
    if (!taskTitle.trim() || !selectedSector || !taskDate.trim()) {
      Alert.alert("Błąd", "Wypełnij wszystkie pola formularza.");
      return;
    }

    // validate date format roughly
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(taskDate)) {
      Alert.alert("Błąd", "Nieprawidłowy format daty. Użyj RRRR-MM-DD.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No session');

      const { error } = await supabase.from('user_tasks').insert({
        user_id: session.user.id,
        title: taskTitle.trim(),
        sector_id: selectedSector.id,
        due_date: taskDate
      });

      if (error) throw error;

      // Refresh tasks
      await fetchTasks();

      // Reset form
      handleCloseModal();

    } catch (err: any) {
      console.error("Save Task Error:", err);
      Alert.alert("Błąd", "Nie udało się zapisać zadania.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-background justify-center items-center" edges={['top']}>
        <ActivityIndicator size="large" color="#C5A07E" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background relative" edges={['top']}>
      <ScrollView className="flex-1 px-6 pt-4" showsVerticalScrollIndicator={false}>
        <Text className="text-3xl font-bold text-primary mb-6">Terminarz i Zadania</Text>

        <View className="flex-row mb-6 bg-card p-1 rounded-2xl">
          <TouchableOpacity 
            onPress={() => setFilter('active')}
            className={`flex-1 py-3 items-center rounded-xl ${filter === 'active' ? 'bg-[#C5A07E]' : 'bg-transparent'}`}
          >
            <Text className={`font-bold ${filter === 'active' ? 'text-[#FAF9F6]' : 'text-muted'}`}>Aktywne</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => setFilter('completed')}
            className={`flex-1 py-3 items-center rounded-xl ${filter === 'completed' ? 'bg-[#C5A07E]' : 'bg-transparent'}`}
          >
            <Text className={`font-bold ${filter === 'completed' ? 'text-[#FAF9F6]' : 'text-muted'}`}>Zrobione</Text>
          </TouchableOpacity>
        </View>

        <View className="mb-6">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 20 }}>
            <TouchableOpacity
              onPress={() => setSelectedSectorId(null)}
              className={`rounded-full px-4 py-2 mr-3 ${selectedSectorId === null ? 'bg-[#C5A07E]' : 'bg-[#122D24]'}`}
            >
              <Text className={`font-bold ${selectedSectorId === null ? 'text-[#0B1F17]' : 'text-primary'}`}>Wszystkie</Text>
            </TouchableOpacity>
            {sectors.map(sector => (
              <TouchableOpacity
                key={sector.id}
                onPress={() => setSelectedSectorId(sector.id)}
                className={`rounded-full px-4 py-2 mr-3 border border-white/5 ${selectedSectorId === sector.id ? 'bg-[#C5A07E]' : 'bg-[#122D24]'}`}
              >
                <Text className={`font-bold ${selectedSectorId === sector.id ? 'text-[#0B1F17]' : 'text-primary'}`}>{sector.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {filteredTasks.length === 0 ? (
          <View className="flex-1 justify-center items-center mt-20">
            <Text className="text-muted text-base">
              {filter === 'active' ? 'Brak aktywnych zadań.' : 'Brak zakończonych zadań.'}
            </Text>
          </View>
        ) : (
          <View className="pb-24">
            {filter === 'active' ? (
              groupTasks(filteredTasks).map(group => (
                <View key={group.title}>
                  <Text className="text-[#C5A07E] font-bold text-xs tracking-widest uppercase mt-6 mb-4 ml-2">{group.title}</Text>
                  {group.data.map(item => renderTaskCard(item))}
                </View>
              ))
            ) : (
              filteredTasks.map(item => renderTaskCard(item))
            )}
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity 
        onPress={() => setIsModalVisible(true)}
        className="absolute bottom-6 right-6 bg-[#C5A07E] w-14 h-14 rounded-full items-center justify-center shadow-lg"
      >
        <Plus color="#FAF9F6" size={28} />
      </TouchableOpacity>

      {/* Main Task Creation Modal */}
      <Modal visible={isModalVisible} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-[#0B1F17] rounded-t-[32px] pt-8 pb-12 px-6 shadow-lg h-[80%] flex-col">
            <View className="flex-row justify-between items-center mb-6">
              <Text className="text-2xl font-bold text-primary">
                {isSelectingSector ? 'Wybierz Kwaterę' : 'Nowe Zadanie'}
              </Text>
              <TouchableOpacity onPress={handleCloseModal} className="bg-card w-10 h-10 rounded-full items-center justify-center">
                <X color="#FAF9F6" size={20} />
              </TouchableOpacity>
            </View>

            {isSelectingSector ? (
              <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                {sectors.map(sector => (
                  <TouchableOpacity
                    key={sector.id}
                    onPress={() => {
                      setSelectedSector(sector);
                      setIsSelectingSector(false);
                    }}
                    className={`p-5 rounded-3xl mb-3 flex-row justify-between items-center ${selectedSector?.id === sector.id ? 'bg-[#122D24] border border-[#2D6A4F]' : 'bg-card'}`}
                  >
                    <View>
                      <Text className="text-primary font-bold text-lg">{sector.name}</Text>
                      <Text className="text-muted mt-1 font-medium">{sector.area_ha} ha</Text>
                    </View>
                    {selectedSector?.id === sector.id && <Check color="#4ADE80" size={24} />}
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() => setIsSelectingSector(false)}
                  className="mt-4 p-5 rounded-3xl items-center bg-card"
                >
                  <Text className="text-primary font-bold">Wróć</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : (
              <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                <Text className="text-muted text-sm uppercase font-bold mb-2 tracking-widest">TREŚĆ ZADANIA</Text>
                <TextInput
                  value={taskTitle}
                  onChangeText={setTaskTitle}
                  placeholder="np. Rozwiesić pułapki na owocówkę"
                  placeholderTextColor="#A19C8A"
                  className="bg-card text-primary font-medium p-5 rounded-3xl mb-4"
                />

                <Text className="text-muted text-sm uppercase font-bold mb-2 tracking-widest">KWATERA</Text>
                <TouchableOpacity 
                  onPress={() => setIsSelectingSector(true)}
                  className="bg-card flex-row items-center justify-between p-5 rounded-3xl mb-4"
                >
                  <Text className="text-primary font-bold">{selectedSector ? selectedSector.name : 'Wybierz kwaterę'}</Text>
                  <ChevronDown color="#FAF9F6" size={20} />
                </TouchableOpacity>

                <Text className="text-muted text-sm uppercase font-bold mb-2 tracking-widest">TERMIN</Text>
                <TouchableOpacity 
                  onPress={() => setShowDatePicker(true)}
                  className={`bg-card flex-row items-center justify-between p-5 rounded-3xl ${showDatePicker ? 'mb-4' : 'mb-8'}`}
                >
                  <Text className="text-primary font-medium">{taskDate}</Text>
                  <Clock color="#FAF9F6" size={20} />
                </TouchableOpacity>

                {showDatePicker && (
                  <View className="bg-card rounded-3xl mb-8 overflow-hidden">
                    <DateTimePicker
                      value={new Date(taskDate)}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      themeVariant="dark"
                      textColor="#FAF9F6"
                      onChange={(event: any, selectedDate?: Date) => {
                        if (Platform.OS !== 'ios' || event.type === 'dismissed') {
                          setShowDatePicker(false);
                        }
                        if (selectedDate) {
                          setTaskDate(format(selectedDate, 'yyyy-MM-dd'));
                        }
                      }}
                    />
                    {Platform.OS === 'ios' && (
                      <TouchableOpacity 
                        onPress={() => setShowDatePicker(false)}
                        className="bg-[#C5A07E] p-4 m-4 rounded-xl items-center"
                      >
                        <Text className="text-primary font-bold">Zatwierdź Termin</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                <TouchableOpacity 
                  onPress={handleSaveTask} 
                  disabled={isSubmitting}
                  className={`rounded-full py-5 items-center justify-center ${isSubmitting ? 'bg-[#122D24]' : 'bg-[#C5A07E]'}`}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#FAF9F6" />
                  ) : (
                    <Text className="text-primary text-lg font-bold tracking-widest">ZAPISZ ZADANIE</Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}
