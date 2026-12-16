import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { RequireLogin } from './components/Session';
import { LoginScreen } from './screens/LoginScreen';
import { PitchLanding, PitchOverlay } from './pitch/PitchTour';
import { DataProvider } from './data/DataContext';
import { AssistantScreen } from './screens/AssistantScreen';
import { AccessoriesScreen } from './screens/AccessoriesScreen';
import { AppointmentsScreen } from './screens/AppointmentsScreen';
import { ContactScreen } from './screens/ContactScreen';
import { DeathReportScreen } from './screens/DeathReportScreen';
import { DevicesScreen } from './screens/DevicesScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MeterReadingScreen } from './screens/MeterReadingScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { VisitDetailScreen } from './screens/VisitDetailScreen';

export function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <HashRouter>
          <Routes>
            <Route path="inloggen" element={<LoginScreen />} />
            <Route path="pitch" element={<PitchLanding />} />
            <Route
              element={
                <RequireLogin>
                  <Layout />
                </RequireLogin>
              }
            >
              <Route index element={<HomeScreen />} />
              <Route path="afspraken" element={<AppointmentsScreen />} />
              <Route path="afspraken/:id" element={<VisitDetailScreen />} />
              <Route path="apparatuur" element={<DevicesScreen />} />
              <Route path="apparatuur/:deviceId/tellerstand" element={<MeterReadingScreen />} />
              <Route path="tellerstand" element={<MeterReadingScreen />} />
              <Route path="accessoires" element={<AccessoriesScreen />} />
              <Route path="contact" element={<ContactScreen />} />
              <Route path="assistent" element={<AssistantScreen />} />
              <Route path="profiel" element={<ProfileScreen />} />
              <Route path="overlijden-melden" element={<DeathReportScreen />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          <PitchOverlay />
        </HashRouter>
      </DataProvider>
    </ErrorBoundary>
  );
}
