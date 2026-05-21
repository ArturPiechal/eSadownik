import { View, Text, TextInput, TextInputProps } from 'react-native';
import { ElementType } from 'react';

interface AuthInputProps extends TextInputProps {
  label: string;
  icon: ElementType;
  error?: string;
}

export function AuthInput({ label, icon: Icon, error, ...props }: AuthInputProps) {
  return (
    <View className="mb-6">
      <Text className="text-muted text-sm font-bold uppercase tracking-widest mb-2">{label}</Text>
      <View className={`bg-card flex-row items-center border ${error ? 'border-red-500' : 'border-[#FAF9F6]/10'} rounded-2xl px-4 py-4`}>
        <Icon color={error ? '#EF4444' : '#A19C8A'} size={20} />
        <TextInput 
          className="flex-1 text-primary font-bold text-[17px] ml-3 p-0"
          placeholderTextColor="#A19C8A"
          {...props}
        />
      </View>
      {error && <Text className="text-red-500 text-sm mt-2 ml-1 font-medium">{error}</Text>}
    </View>
  );
}
