import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { screens } from './views/screens/catalog';
import { ScreenPage } from './views/screens/ScreenPage';
import { RegistrationPage, ForgotPasswordPage } from './views/screens/AccountPages';
import { DevelopmentNav } from './views/components/DevelopmentNav';
import { authApi } from './models/auth';
import { unconfiguredHolidayCalendar } from './models/holidays';
import { createDashboardSource } from './api/dashboard-source';
import { createCalendarSource } from './api/calendar-api';
export function App({ api = authApi, holidayCalendar = unconfiguredHolidayCalendar, dashboardSource: providedDashboardSource, calendarSource: providedCalendarSource, petHealthCatalogSource, tutorScheduleSource }) {
    const [session, setSession] = useState(null);
    const expireSession = useCallback(() => {
        void api.logout();
        setSession(null);
    }, [api]);
    const dashboardSource = useMemo(() => providedDashboardSource ?? (session?.profile === 'admin' && session?.token
        ? createDashboardSource(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', undefined, session.token, expireSession)
        : undefined), [providedDashboardSource, session?.profile, session?.token, expireSession]);
    const calendarSource = useMemo(() => providedCalendarSource ?? (session?.profile === 'admin' && session?.token
        ? createCalendarSource(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', undefined, session.token, expireSession)
        : undefined), [providedCalendarSource, session?.profile, session?.token, expireSession]);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        api.session().then(s => { if (active)
            setSession(s); }).catch(() => { if (active)
            setSession(null); }).finally(() => { if (active)
            setLoading(false); });
        return () => { active = false; };
    }, [api]);
    useEffect(() => {
        if (!session?.expiresAt) return;
        let active = true;
        let expiryTimer;
        const timer = setTimeout(async () => {
            if (!api.refresh) { expireSession(); return; }
            try {
                const renewed = await api.refresh();
                if (active && renewed) setSession(renewed);
                else if (active) expiryTimer = setTimeout(expireSession, Math.max(0, session.expiresAt - Date.now()));
            } catch {
                if (active) expiryTimer = setTimeout(expireSession, Math.max(0, session.expiresAt - Date.now()));
            }
        }, Math.max(0, session.expiresAt - Date.now() - (api.refresh ? 30000 : 0)));
        return () => { active = false; clearTimeout(timer); clearTimeout(expiryTimer); };
    }, [api, expireSession, session]);
    return <>
    {import.meta.env.DEV && <DevelopmentNav />}
    <Routes>
    <Route path="/esqueceu-senha" element={<ForgotPasswordPage/>}/>
    {screens.map(screen => <Route key={screen.id} path={screen.path} element={screen.id === 'TL04' ? <RegistrationPage api={api}/> : screen.profile && loading ? <p role="status">Carregando…</p> : screen.profile && session?.profile !== screen.profile ? <Navigate to="/entrar" replace/> : <ScreenPage id={screen.id} api={api} session={session} holidayCalendar={holidayCalendar} dashboardSource={dashboardSource} calendarSource={session?.profile === 'admin' ? calendarSource : undefined} petHealthCatalogSource={petHealthCatalogSource} tutorScheduleSource={tutorScheduleSource} onSession={setSession}/>}/>)}

    <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </>;
}
