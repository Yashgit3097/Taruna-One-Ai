import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './providers/queryClient.js';
import { AppRouter } from './router/index.jsx';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
    </QueryClientProvider>
  );
}

export default App;
