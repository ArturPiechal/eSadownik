import React from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Home, ClipboardList, Map as MapIcon, User, FileText } from 'lucide-react-native';

const ICONS: Record<string, any> = {
  index: Home,
  two: ClipboardList,
  tasks: ClipboardList,
  map: MapIcon,
  profile: User,
  reports: FileText,
};

const LABELS: Record<string, string> = {
  index: 'Start',
  tasks: 'Terminarz',
  map: 'Mapa',
  profile: 'Profil',
  reports: 'Raporty',
};

function CustomBottomMenu({ state, descriptors, navigation }: any) {
  return (
    <View className="bg-background w-full">
      <View 
        className="flex-row bg-card rounded-t-[32px] items-center justify-between px-6 pt-5"
        style={{ paddingBottom: Platform.OS === 'ios' ? 32 : 18 }}
      >
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const Icon = ICONS[route.name] || Home;
          const label = LABELS[route.name] || route.name;
          
          const iconColor = isFocused ? '#FAF9F6' : '#A19C8A';
          const textColorClass = isFocused ? 'text-primary' : 'text-muted';

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarTestID}
              onPress={onPress}
              className="flex-1 items-center justify-center p-2"
            >
               <Icon color={iconColor} size={28} />
               <Text className={`text-xs mt-1.5 font-medium capitalize ${textColorClass}`}>
                 {label}
               </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
      }}
      tabBar={(props) => <CustomBottomMenu {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="reports" />
    </Tabs>
  );
}
