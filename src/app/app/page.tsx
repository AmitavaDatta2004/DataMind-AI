import React from 'react';
import MainApp from '@/components/MainApp/MainApp';
import { AppProvider } from '@/context/AppContext';

export default function AppPage() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
