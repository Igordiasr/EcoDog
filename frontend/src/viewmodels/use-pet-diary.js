import { useEffect, useState } from 'react';
import { createPetDiaryApi } from '../api/pet-diary-api';
import { loadTutorPets } from '../models/tutor-pets';
import { presenceDay } from './use-presence';
import { petDiaryFeedback } from './user-feedback';

export function usePetDiary(enabled, requestedId, day, session) {
    const [state, setState] = useState({ data: null, pet: null, loading: false, error: '' });
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
        let selectedPet = null;
        setState({ data: null, pet: null, loading: true, error: '' });
        (async () => {
            const pets = await loadTutorPets(base, session, controller.signal);
            const pet = requestedId ? pets.find(p => p.idPet.toLowerCase() === requestedId.toLowerCase()) : pets[0];
            if (!pet) throw new Error('Selecione um dos seus pets para consultar o diário.');
            selectedPet = pet;
            const api = createPetDiaryApi(base, undefined, session?.token);
            const data = await (day === presenceDay() ? api.day(pet.idPet, day, controller.signal) : api.historyDay(pet.idPet, day, controller.signal));
            if (!controller.signal.aborted) setState({ data, pet, loading: false, error: '' });
        })().catch(error => { if (!controller.signal.aborted) setState({ data: null, pet: selectedPet, loading: false, error: petDiaryFeedback(error) }); });
        return () => controller.abort();
    }, [enabled, requestedId, day, session?.token, session?.id, attempt]);
    return { ...state, reload: () => setAttempt(value => value + 1) };
}
