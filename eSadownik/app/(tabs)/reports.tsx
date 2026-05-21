import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { FileText, Printer } from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export default function ReportsScreen() {
  const [treatments, setTreatments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  const fetchTreatments = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data, error } = await supabase
        .from('treatments')
        .select('*, sectors(name, variety), chemicals(name)')
        .eq('user_id', session.user.id)
        .order('treatment_date', { ascending: true });
        
      if (error) {
        console.error("Error fetching treatments:", error);
      } else if (data) {
        setTreatments(data);
      }
    }
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchTreatments();
    }, [])
  );

  const generatePDF = async () => {
    if (treatments.length === 0) {
      Alert.alert("Brak danych", "Brak zabiegów do wygenerowania raportu.");
      return;
    }
    
    setIsGenerating(true);
    
    try {
      const rowsHtml = treatments.map((t, index) => {
        const date = t.treatment_date ? t.treatment_date.split('T')[0] : 'Brak daty';
        const sectorName = t.sectors?.name || 'Brak danych';
        const sectorVariety = t.sectors?.variety || '';
        const kwatera = `${sectorName} ${sectorVariety}`.trim();
        const purpose = t.purpose || 'Brak danych';
        const chemical = t.chemicals?.name || 'Brak danych';
        const dawka = t.dosage_product ? `${t.dosage_product} kg/L` : 'Brak danych';
        const woda = t.dosage_water ? `${t.dosage_water} L` : 'Brak danych';
        
        return `
          <tr>
            <td>${index + 1}</td>
            <td>${date}</td>
            <td>${kwatera}</td>
            <td>${purpose}</td>
            <td>${chemical}</td>
            <td>${dawka}</td>
            <td>${woda}</td>
          </tr>
        `;
      }).join('');

      const html = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <meta charset="utf-8" />
            <style>
              body {
                font-family: 'Helvetica', 'Arial', sans-serif;
                padding: 20px;
                color: #000;
              }
              h1 {
                text-align: center;
                font-size: 20px;
                margin-bottom: 20px;
                text-transform: uppercase;
              }
              .info {
                margin-bottom: 20px;
                font-size: 14px;
              }
              table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
                font-size: 12px;
              }
              th, td {
                border: 1px solid #000;
                padding: 8px;
                text-align: left;
              }
              th {
                background-color: #f2f2f2;
                font-weight: bold;
                font-size: 11px;
              }
            </style>
          </head>
          <body>
            <h1>Ewidencja Zabiegów Ochrony Roślin</h1>
            <div class="info">
              <p><strong>Sezon:</strong> 2026</p>
              <p><strong>Łączna liczba zarejestrowanych zabiegów:</strong> ${treatments.length}</p>
            </div>
            
            <table>
              <thead>
                <tr>
                  <th width="5%">Lp.</th>
                  <th width="12%">Data zabiegu</th>
                  <th width="20%">Kwatera i Roślina</th>
                  <th width="20%">Zwalczany agrofag / Cel</th>
                  <th width="18%">Nazwa Środka</th>
                  <th width="13%">Dawka preparatu</th>
                  <th width="12%">Ilość wody</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
      
    } catch (error) {
      console.error("PDF generation failed", error);
      Alert.alert("Błąd", "Nie udało się wygenerować raportu PDF.");
    } finally {
      setIsGenerating(false);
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
    <View className="flex-1 bg-background">
      <ScrollView className="flex-1 pb-10" showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <View className="w-full h-56 relative mb-8">
          <Image 
            source={{ uri: 'https://images.unsplash.com/photo-1592982537447-6f2c6e0c0671?auto=format&fit=crop&q=80&w=1000' }}
            className="w-full h-full absolute"
            resizeMode="cover"
          />
          <View className="absolute inset-0 bg-[#0B1F17]/60" />
          <SafeAreaView className="absolute inset-0 justify-end pb-6 px-6" edges={['top']}>
            <Text className="text-4xl font-bold text-primary tracking-tight">Raporty</Text>
            <Text className="text-muted font-medium text-sm mt-1">Oficjalna ewidencja PIORiN</Text>
          </SafeAreaView>
        </View>

        <View className="px-6">
          <View className="bg-card p-6 rounded-[32px] mb-8 border border-white/5 shadow-sm">
            <View className="flex-row items-center mb-4 gap-3">
              <View className="w-12 h-12 bg-[#122D24] rounded-full items-center justify-center border border-[#2D6A4F]">
                <FileText color="#4ADE80" size={24} />
              </View>
              <View>
                <Text className="text-xl font-bold text-primary">Sezon 2026</Text>
                <Text className="text-muted text-sm mt-1">Rejestr Zabiegów</Text>
              </View>
            </View>
            
            <View className="bg-[#0B1A14] p-4 rounded-xl border border-white/5">
              <Text className="text-muted text-xs uppercase font-bold tracking-widest mb-1">Status Rejestru</Text>
              <Text className="text-primary font-medium text-sm">Liczba zabiegów: {treatments.length}</Text>
            </View>
          </View>

          <TouchableOpacity 
            onPress={generatePDF}
            disabled={isGenerating || treatments.length === 0}
            className={`flex-row items-center justify-center py-5 rounded-full shadow-lg gap-3 ${isGenerating || treatments.length === 0 ? 'bg-[#122D24] opacity-50' : 'bg-[#C5A07E]'}`}
          >
            {isGenerating ? (
              <ActivityIndicator color="#FAF9F6" />
            ) : (
              <>
                <Printer color={treatments.length === 0 ? '#A19C8A' : '#0B1F17'} size={24} />
                <Text className={`text-lg font-bold ${treatments.length === 0 ? 'text-muted' : 'text-[#0B1F17]'}`}>Generuj E-Rejestr (PDF)</Text>
              </>
            )}
          </TouchableOpacity>
          
          {treatments.length === 0 && (
            <Text className="text-muted text-center mt-6 text-sm">
              Brak zabiegów w systemie. Dodaj zabiegi lub zaimportuj je z profilu, aby wygenerować raport.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
