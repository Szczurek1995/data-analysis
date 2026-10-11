import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { useToast } from "../../app/composables/useToast";

// Mock vue's ref to work outside component context
vi.mock("vue", () => ({
  ref: <T>(val: T) => ({ value: val }),
}));

describe("useToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Reset toast state between tests
    const { dismissAll } = useToast();
    dismissAll();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds a toast and returns an id", () => {
    const { toast, toasts } = useToast();

    const id = toast({ title: "Hello" });

    expect(id).toBeDefined();
    expect(typeof id).toBe("string");
    expect(toasts.value.length).toBeGreaterThanOrEqual(1);
  });

  it("toast has correct properties", () => {
    const { toast, toasts } = useToast();

    toast({ title: "Test", description: "Desc", variant: "error" });

    const last = toasts.value[toasts.value.length - 1];
    expect(last.title).toBe("Test");
    expect(last.description).toBe("Desc");
    expect(last.variant).toBe("error");
  });

  it("auto-dismisses after duration", () => {
    const { toast, toasts } = useToast();

    toast({ title: "Temporary", duration: 3000 });
    const initialLength = toasts.value.length;

    vi.advanceTimersByTime(3000);

    expect(toasts.value.length).toBe(initialLength - 1);
  });

  it("uses default duration of 5000ms", () => {
    const { toast, toasts } = useToast();

    toast({ title: "Default duration" });
    const initialLength = toasts.value.length;

    vi.advanceTimersByTime(4999);
    expect(toasts.value.length).toBe(initialLength);

    vi.advanceTimersByTime(1);
    expect(toasts.value.length).toBe(initialLength - 1);
  });

  it("does not auto-dismiss when duration is 0", () => {
    const { toast, toasts } = useToast();

    toast({ title: "Persistent", duration: 0 });
    const initialLength = toasts.value.length;

    vi.advanceTimersByTime(60000);
    expect(toasts.value.length).toBe(initialLength);
  });

  it("dismiss removes a specific toast by id", () => {
    const { toast, dismiss, toasts } = useToast();

    const id1 = toast({ title: "First", duration: 0 });
    const id2 = toast({ title: "Second", duration: 0 });

    dismiss(id1);

    expect(toasts.value.find((t) => t.id === id1)).toBeUndefined();
    expect(toasts.value.find((t) => t.id === id2)).toBeDefined();
  });

  it("dismissAll clears all toasts", () => {
    const { toast, dismissAll, toasts } = useToast();

    toast({ title: "One", duration: 0 });
    toast({ title: "Two", duration: 0 });
    toast({ title: "Three", duration: 0 });

    dismissAll();

    expect(toasts.value).toHaveLength(0);
  });

  it("generates unique ids", () => {
    const { toast } = useToast();

    const id1 = toast({ title: "A" });
    const id2 = toast({ title: "B" });
    const id3 = toast({ title: "C" });

    expect(id1).not.toBe(id2);
    expect(id2).not.toBe(id3);
  });

  it("defaults variant to undefined when not specified", () => {
    const { toast, toasts } = useToast();

    toast({ title: "No variant" });

    const last = toasts.value[toasts.value.length - 1];
    expect(last.variant).toBeUndefined();
  });
});
