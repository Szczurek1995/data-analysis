import { createFirestoreData } from '~/services/firestore-data';
export type { TrainingPreferences } from '#shared/types/domain';

export default defineNuxtPlugin(() => createFirestoreData());
