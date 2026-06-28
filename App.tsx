import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ModelProvider } from './src/models/ModelContext';
import CameraScreen from './src/screens/CameraScreen';
import { SettingsProvider } from './src/settings/SettingsContext';

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ModelProvider>
          <SettingsProvider>
            <View style={styles.root}>
              <StatusBar style="light" />
              <CameraScreen />
            </View>
          </SettingsProvider>
        </ModelProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
