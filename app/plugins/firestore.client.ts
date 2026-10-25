import { createFirestoreData } from '~/services/firebase/firestore-data';
export type { TrainingPreferences } from '#shared/types/domain';

export default defineNuxtPlugin(() => createFirestoreData());
