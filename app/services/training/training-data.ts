import { ref, type Ref } from 'vue';
import type { Firestore, Unsubscribe } from 'firebase/firestore';
import type { ActivityModel, AnalysisEntry } from '#shared/types/domain';
import { competitionDateIso } from '#shared/utils/analysis-planning';
import type { PlanApprovalSelection, PlannedWorkout, ProposedWorkout, RecurringGoal, TrainingPlan } from '#shared/types/training';
import { proposalIds, validId, validateGoal, validateProposedWorkout, validateWorkout } from '#shared/utils/training';
import { matchesSport } from '#shared/utils/sports';
import { acknowledged } from '../firebase/firestore-writes';
import { localDay } from '~/utils/training/metrics';

type Sdk = typeof import('firebase/firestore');
export function createTrainingData(deps: { sdk(): Sdk; db(): Firestore; uid: Ref<string | null>; generation(): number }) {
  const workouts = ref<PlannedWorkout[]>([]), goals = ref<RecurringGoal[]>([]), plans = ref<TrainingPlan[]>([]);
  const loaded = ref(false), error = ref(''), busy = ref(false);
  let subscriptions: Unsubscribe[] = [];
  let listenerVersion = 0;
  let loadTimer: ReturnType<typeof setTimeout> | undefined;
  function stop() {
    ++listenerVersion;
    clearTimeout(loadTimer);
    subscriptions.forEach(unsubscribe => unsubscribe()); subscriptions = [];
    workouts.value = []; goals.value = []; plans.value = []; loaded.value = false; error.value = ''; busy.value = false;
  }
  function reference(collection: string, id: string) {
    if (!deps.uid.value || !validId(id)) throw new Error('The training connection is not ready.');
    return deps.sdk().doc(deps.db(), 'users', deps.uid.value, collection, id);
  }
  function start() {
    stop();
    if (!deps.uid.value) return;
    const epoch = deps.generation(), owner = deps.uid.value, version = listenerVersion;
    const seen = new Set<string>();
    loadTimer = setTimeout(() => {
      if (version === listenerVersion && !loaded.value) error.value = 'Training data took too long to load. Please retry.';
    }, 20_000);
    const sdk = deps.sdk();
    const listen = <T>(collection: string, target: Ref<T[]>, parse: (value: unknown) => T) => {
      subscriptions.push(sdk.onSnapshot(sdk.collection(deps.db(), 'users', owner, collection), { includeMetadataChanges: true }, snapshot => {
        if (version !== listenerVersion || epoch !== deps.generation() || owner !== deps.uid.value || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
        try {
          target.value = snapshot.docs.map(doc => parse({ ...doc.data(), id: doc.id }));
          seen.add(collection);
          loaded.value = seen.size === 3;
          if (loaded.value) { error.value = ''; clearTimeout(loadTimer); }
        } catch { seen.delete(collection); loaded.value = false; error.value = 'Invalid saved training data. Please check your training documents.'; clearTimeout(loadTimer); }
      }, () => {
        if (version !== listenerVersion || epoch !== deps.generation() || owner !== deps.uid.value) return;
        loaded.value = false;
        seen.delete(collection); clearTimeout(loadTimer);
        error.value = 'Could not load training data. Check the Firestore rules and retry.';
      }));
    };
    listen('plannedWorkouts', workouts, validateWorkout);
    listen('runningGoals', goals, validateGoal);
    listen('trainingPlans', plans, value => value as TrainingPlan);
  }
  async function write<T>(work: (check: () => void) => Promise<T>): Promise<T> {
    if (!loaded.value || busy.value || !deps.uid.value) throw new Error('Wait for the training connection to be ready.');
    const epoch = deps.generation(), owner = deps.uid.value;
    const check = () => { if (epoch !== deps.generation() || owner !== deps.uid.value) throw new Error('The account has changed.'); };
    busy.value = true;
    try { const result = await work(check); check(); return result; }
    finally { if (epoch === deps.generation() && owner === deps.uid.value) busy.value = false; }
  }
  async function saveGoal(value: RecurringGoal) {
    const goal = validateGoal(value);
    await write(async () => acknowledged(deps.sdk().setDoc(reference('runningGoals', goal.id), goal)));
  }
  async function deleteGoal(id: string) {
    await write(async () => acknowledged(deps.sdk().deleteDoc(reference('runningGoals', id))));
  }
  async function saveWorkout(value: PlannedWorkout, remove = false, expected?: PlannedWorkout) {
    const workout = validateWorkout(value);
    const sdk = deps.sdk();
    await write(async check => acknowledged(sdk.runTransaction(deps.db(), async tx => {
      check();
      const ref = reference('plannedWorkouts', workout.id);
      const saved = await tx.get(ref);
      const previous = saved.exists() ? validateWorkout(saved.data()) : null;
      if (expected && (!previous || JSON.stringify(previous) !== JSON.stringify(validateWorkout(expected)))) throw new Error('This workout changed in another window. Reopen it and retry.');
      const nextActivityId = remove ? null : workout.activityId;
      const previousLink = previous?.activityId != null ? reference('activityLinks', String(previous.activityId)) : null;
      const oldLink = previousLink ? await tx.get(previousLink) : null;
      const nextLink = nextActivityId !== null ? reference('activityLinks', String(nextActivityId)) : null;
      const link = nextLink ? await tx.get(nextLink) : null;
      const activity = nextActivityId !== null ? await tx.get(reference('activities', String(nextActivityId))) : null;
      if (nextActivityId !== null && (!activity?.exists() || !matchesSport(activity.data() as ActivityModel, workout.sport ?? 'Run'))) throw new Error('Choose an existing activity of the same sport.');
      if (link?.exists() && link.data().workoutId !== workout.id) throw new Error('This activity is already linked to another workout.');
      check();
      if (previousLink && previous?.activityId !== nextActivityId && oldLink?.data()?.workoutId === workout.id) tx.delete(previousLink);
      if (nextLink) tx.set(nextLink, { activityId: nextActivityId, workoutId: workout.id });
      if (remove) tx.delete(ref); else tx.set(ref, workout);
    })));
  }
  async function publishPlan(sourceId: string, title: string, proposals: ProposedWorkout[], replaceIds: string[] = [], selection?: PlanApprovalSelection) {
    if (!validId(sourceId) || !title.trim() || title.length > 200 || !proposals.length || proposals.length > 100 || replaceIds.length > 100 || !replaceIds.every(validId)) throw new Error('Review the plan before saving.');
    if (selection && (typeof selection.complete !== 'boolean' || selection.proposalIds.length !== proposals.length || new Set(selection.proposalIds).size !== proposals.length || selection.proposalIds.some(id => !Number.isSafeInteger(id) || id < 0 || id >= 100))) throw new Error('Review the selected proposals before saving.');
    const approval = selection ? { proposalIds: [...selection.proposalIds], complete: selection.complete } : undefined;
    const rows: PlannedWorkout[] = proposals.map(value => ({ ...validateProposedWorkout(value), id: crypto.randomUUID(), planId: sourceId, activityId: null, skipped: false, notes: '', effort: null }));
    const expectedReplacements = new Map(workouts.value.filter(row => replaceIds.includes(row.id)).map(row => [row.id, validateWorkout(row)]));
    const sdk = deps.sdk();
    await write(async check => acknowledged(sdk.runTransaction(deps.db(), async tx => {
      check();
      const planRef = reference('trainingPlans', sourceId);
      const source = await tx.get(reference('analyses', sourceId));
      if (!source.exists()) throw new Error('This analysis is no longer saved. Save it before adding its workouts.');
      const sourceAnalysis = source.data() as Partial<AnalysisEntry>;
      const competitionDate = sourceAnalysis.trainingGoal === 'race' ? competitionDateIso(sourceAnalysis.targetDate) : null;
      if (competitionDate && rows.some(row => row.date > competitionDate)) throw new Error(`Race preparation ends on ${competitionDate}. Edit or reject workouts scheduled after this date.`);
      const savedPlan = await tx.get(planRef);
      const previous = savedPlan.exists() ? savedPlan.data() as TrainingPlan : null;
      if (previous && (!approval || previous.completed !== false)) throw new Error('This proposal has already been added to the calendar.');
      if (approval && (!Array.isArray(source.data().proposedWorkouts) || approval.proposalIds.some(id => id >= source.data().proposedWorkouts.length))) throw new Error('The source proposals changed. Reopen the analysis and review them again.');
      const approvedIds = previous?.approvedProposalIds ?? [];
      const rejectedIds = proposalIds(source.data().rejectedProposalIds);
      if ((!approval && rejectedIds.length) || approval?.proposalIds.some(id => rejectedIds.includes(id))) throw new Error('A selected proposal has been rejected. Reopen the analysis to review the remaining proposals.');
      if (approval?.proposalIds.some(id => approvedIds.includes(id))) throw new Error('A selected workout has already been added to the calendar. Reopen the analysis to review the remaining proposals.');
      const replacements = await Promise.all([...new Set(replaceIds)].map(async id => ({ id, ref: reference('plannedWorkouts', id), snapshot: await tx.get(reference('plannedWorkouts', id)) })));
      for (const item of replacements) {
        const expected = expectedReplacements.get(item.id);
        const saved = item.snapshot.data();
        if (!saved || !expected || saved.activityId !== null || saved.skipped || !rows.some(row => row.date === saved.date) || JSON.stringify(validateWorkout(saved)) !== JSON.stringify(expected)) throw new Error('A workout selected for replacement changed. Review the proposal again.');
      }
      check();
      tx.set(planRef, {
        id: sourceId, title: previous?.title ?? title.trim(), createdAt: previous?.createdAt ?? new Date().toISOString(),
        ...(approval ? { approvedProposalIds: [...approvedIds, ...approval.proposalIds], completed: approval.complete || new Set([...approvedIds, ...approval.proposalIds, ...rejectedIds]).size === source.data().proposedWorkouts.length } : {}),
      } satisfies TrainingPlan);
      replacements.forEach(item => tx.delete(item.ref));
      rows.forEach(row => tx.set(reference('plannedWorkouts', row.id), row));
    })));
  }
  async function rejectProposals(sourceId: string, ids: number[]) {
    if (!validId(sourceId) || !ids.length || proposalIds(ids).length !== ids.length) throw new Error('Review the proposals before rejecting them.');
    const selected = [...ids];
    const sdk = deps.sdk();
    await write(async check => acknowledged(sdk.runTransaction(deps.db(), async tx => {
      check();
      const sourceRef = reference('analyses', sourceId);
      const source = await tx.get(sourceRef);
      if (!source.exists()) throw new Error('This analysis is no longer saved. Save it before rejecting its workouts.');
      const saved = source.data();
      if (!Array.isArray(saved.proposedWorkouts) || selected.some(id => id >= saved.proposedWorkouts.length)) throw new Error('The source proposals changed. Reopen the analysis and review them again.');
      const plan = await tx.get(reference('trainingPlans', sourceId));
      const approval = plan.exists() ? plan.data() as TrainingPlan : null;
      if (approval && (approval.completed !== false || selected.some(id => approval.approvedProposalIds?.includes(id)))) throw new Error('A selected workout has already been added to the calendar. Reopen the analysis to review the remaining proposals.');
      check();
      tx.set(sourceRef, { ...saved, rejectedProposalIds: [...new Set([...proposalIds(saved.rejectedProposalIds), ...selected])].sort((a, b) => a - b) });
    })));
  }
  async function copyWorkouts(operationId: string, proposals: ProposedWorkout[]) {
    if (!validId(operationId) || operationId.length > 80 || !proposals.length || proposals.length > 100) throw new Error('Select between 1 and 100 workouts to copy.');
    const rows: PlannedWorkout[] = proposals.map((value, index) => ({ ...validateProposedWorkout(value), id: `${operationId}-${index}`, planId: null, activityId: null, skipped: false, notes: '', effort: null }));
    const sdk = deps.sdk();
    await write(async check => acknowledged(sdk.runTransaction(deps.db(), async tx => {
      check();
      const snapshots = await Promise.all(rows.map(row => tx.get(reference('plannedWorkouts', row.id))));
      const existing = snapshots.filter(snapshot => snapshot.exists()).length;
      if (existing) {
        if (existing === rows.length && snapshots.every((snapshot, index) => JSON.stringify(validateWorkout(snapshot.data())) === JSON.stringify(rows[index]))) return;
        throw new Error('This copy has already been saved or changed. Review the calendar before starting a new copy.');
      }
      check();
      if (rows.some(row => row.date < localDay(new Date()))) throw new Error('Choose today or a future date.');
      rows.forEach(row => tx.set(reference('plannedWorkouts', row.id), row));
    })));
  }
  return { workouts, goals, plans, loaded, error, busy, start, stop, saveGoal, deleteGoal, saveWorkout, publishPlan, rejectProposals, copyWorkouts };
}
