import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { LeaderboardPage } from './pages/LeaderboardPage.jsx'
import { HangarPage } from './pages/HangarPage.jsx'
import { CalendarPage } from './pages/CalendarPage.jsx'
import { ProfilePage } from './pages/ProfilePage.jsx'
import { CommissionerPage } from './pages/CommissionerPage.jsx'
import { AdminPage } from './pages/AdminPage.jsx'
import { SponsorsPage } from './pages/SponsorsPage.jsx'
import { MatchHistoryPage } from './pages/MatchHistoryPage.jsx'
import { SeasonConfigPage } from './pages/SeasonConfigPage.jsx'
import { SponsorDashboardPage } from './pages/SponsorDashboardPage.jsx'

const router = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <LeaderboardPage /> },
      { path: 'hangar', element: <HangarPage /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'commissioner', element: <CommissionerPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: 'sponsors', element: <SponsorsPage /> },
      { path: 'match-history', element: <MatchHistoryPage /> },
      { path: 'season-config', element: <SeasonConfigPage /> },
      { path: 'sponsor-dashboard', element: <SponsorDashboardPage /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
