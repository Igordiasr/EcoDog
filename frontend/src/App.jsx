import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { screens } from './views/screens/catalog';
import { ScreenPage } from './views/screens/ScreenPage';
import { RegistrationPage, ForgotPasswordPage, ResetPasswordPage } from './views/screens/AccountPages';
import { DevelopmentNav } from './views/components/DevelopmentNav';
import { authApi } from './models/auth';
import { unconfiguredHolidayCalendar } from './models/holidays';
import { createDashboardSource } from './api/dashboard-source';
import { createCalendarSource } from './api/calendar-api';
export function App({ api = authApi, holidayCalendar = unconfiguredHolidayCalendar, dashboardSource: providedDashboardSource, calendarSource: providedCalendarSource, petHealthCatalogSource, tutorScheduleSource }) {
    const [session, setSession] = useState(null);
    const sessionRef = useRef(session);
    sessionRef.current = session;
    const refreshSession = useCallback(async expectedToken => {
        if (!api.refresh || !expectedToken || sessionRef.current?.token !== expectedToken) return true;
        try {
            const next = await api.refresh();
            setSession(current => current?.token === expectedToken ? next : current);
            return true;
        } catch (error) {
            if (error.status === 401 || error.status === 403) {
                setSession(current => current?.token === expectedToken ? null : current);
                return true;
            }
            return false;
        }
    }, [api]);
    const dashboardSource = useMemo(() => providedDashboardSource ?? (session?.profile === 'admin' && session?.token
        ? createDashboardSource(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', undefined, session.token, () => void refreshSession(session.token))
        : undefined), [providedDashboardSource, session?.profile, session?.token, refreshSession]);
    const calendarSource = useMemo(() => providedCalendarSource ?? (session?.profile === 'admin' && session?.token
        ? createCalendarSource(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080', undefined, session.token, () => void refreshSession(session.token))
        : undefined), [providedCalendarSource, session?.profile, session?.token, refreshSession]);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        api.session().then(s => { if (active)
            setSession(current => current || s); }).catch(() => {}).finally(() => { if (active)
            setLoading(false); });
        return () => { active = false; };
    }, [api]);
    useEffect(() => {
        if (!session?.expiresAt || !api.refresh) return;
        let active = true, timer;
        const run = async () => {
            clearTimeout(timer);
            const completed = await refreshSession(session.token);
            if (active && !completed) timer = setTimeout(run, 30000);
        };
        const resume = () => {
            if (document.visibilityState === 'visible' && session.expiresAt - Date.now() <= 60000) void run();
        };
        timer = setTimeout(run, Math.max(1000, session.expiresAt - Date.now() - 30000));
        document.addEventListener('visibilitychange', resume);
        window.addEventListener('online', resume);
        return () => { active = false; clearTimeout(timer); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', resume); };
    }, [api, refreshSession, session]);
    return <>
    {import.meta.env.DEV && <DevelopmentNav />}
    <Routes>
    <Route path="/esqueceu-senha" element={<ForgotPasswordPage api={api}/>}/>
    <Route path="/redefinir-senha" element={<ResetPasswordPage api={api}/>}/>
    {screens.map(screen => <Route key={screen.id} path={screen.path} element={screen.id === 'TL04' ? <RegistrationPage api={api}/> : screen.profile && loading ? <p role="status">Carregando…</p> : screen.profile && session?.profile !== screen.profile ? <Navigate to="/entrar" replace/> : <ScreenPage id={screen.id} api={api} session={session} holidayCalendar={holidayCalendar} dashboardSource={dashboardSource} calendarSource={session?.profile === 'admin' ? calendarSource : undefined} petHealthCatalogSource={petHealthCatalogSource} tutorScheduleSource={tutorScheduleSource} onSession={setSession} onSessionExpired={() => void refreshSession(session?.token)}/>}/>)}

    <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </>;
}
